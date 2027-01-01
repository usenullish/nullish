import { expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { OnboardingPage } from "./onboarding.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import type {
  MigrationDatasetType,
  MigrationProvider,
} from "../../packages/schema/src/db/constants/migrations";

const FIXTURES = join(process.cwd(), "e2e", "fixtures", "bexio");
const BANANA_FIXTURES = join(process.cwd(), "e2e", "fixtures", "banana");

const toCents = (text: string): number => Number(text.replace(/[^\d-]/g, ""));

const TIMEOUT_MIGRATION = { timeout: 60_000 };
const TIMEOUT_EXPORT = { timeout: 60_000 };

export class MigrationPage extends OnboardingPage {
  get #organizationPath(): string {
    const [, organizationId] = /\/orgs\/([^/]+)/.exec(new URL(this.page.url()).pathname) ?? [];

    expect(organizationId).toBeDefined();

    return `/orgs/${organizationId}`;
  }

  async movePeriod({ startOn, endOn }: { startOn: string; endOn: string }): Promise<void> {
    const periodsPath = `${this.#organizationPath}/accounting/settings/periods`;

    await this.page.goto(periodsPath);

    await this.click(testIds.periods.actions);
    await this.click(testIds.periods.edit);

    await this.page.getByTestId(testIds.periods.startOn).fill(startOn);
    await this.page.getByTestId(testIds.periods.endOn).fill(endOn);

    await this.click(testIds.periods.save);

    await expect(this.page).toHaveURL(periodsPath);
  }

  async editPeriod({ startOn, endOn }: { startOn: string; endOn: string }): Promise<void> {
    const periodsPath = `${this.#organizationPath}/accounting/settings/periods`;

    await this.page.goto(periodsPath);

    await this.click(testIds.periods.actions);
    await this.click(testIds.periods.edit);

    await this.page.getByTestId(testIds.periods.startOn).fill(startOn);
    await this.page.getByTestId(testIds.periods.endOn).fill(endOn);

    await this.click(testIds.periods.save);

    await expect(this.page).toHaveURL(periodsPath);
  }

  async createNetRateTax({
    code,
    rate,
    netRate,
    startOn,
  }: {
    code: string;
    rate: string;
    netRate: string;
    startOn: string;
  }): Promise<void> {
    const ratesPath = `${this.#organizationPath}/accounting/vat/rates`;

    await this.page.goto(`${ratesPath}/new`);

    await this.page.getByTestId(testIds.vatRate.code).fill(code);
    await this.page.getByTestId(testIds.vatRate.rate).fill(rate);
    await this.page.getByTestId(testIds.vatRate.netRate).fill(netRate);
    await this.page.getByTestId(testIds.vatRate.startOn).fill(startOn);

    await this.click(testIds.vatRate.submit);

    await expect(this.page).toHaveURL(ratesPath);
  }

  async startMigration({ provider }: { provider: MigrationProvider }): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/migrations/new`);

    await this.click(testIds.migration.source);
    await this.click(`${testIds.migration.source}-${provider}`);

    await this.click(testIds.migration.next);

    await expect(this.page).toHaveURL(/\/migrations\/[^/]+\/import$/);
  }

  async uploadDataset({
    type,
    file,
    validOn,
  }: {
    type: MigrationDatasetType;
    file: string;
    validOn?: string;
  }): Promise<void> {
    await this.click(testIds.migration.addFile);

    await this.click(testIds.migration.type);
    await this.click(`${testIds.migration.type}-${type}`);

    if (validOn !== undefined) {
      await this.page.getByTestId(testIds.migration.validOn).fill(validOn);
    }

    await this.page
      .getByTestId(testIds.migration.file)
      .locator("input[type=file]")
      .setInputFiles(join(FIXTURES, file));

    await this.click(testIds.migration.upload);

    await expect(this.page.getByTestId(testIds.migration.upload)).toBeHidden();
  }

  async uploadBundle({ file, validOn }: { file: string; validOn: string }): Promise<void> {
    await this.click(testIds.migration.addFile);

    await this.page
      .getByTestId(testIds.migration.file)
      .locator("input[type=file]")
      .setInputFiles(join(BANANA_FIXTURES, file));

    await this.page.getByTestId(testIds.migration.validOn).fill(validOn);

    await this.click(testIds.migration.upload);

    await expect(this.page.getByTestId(testIds.migration.upload)).toBeHidden();
  }

  async runMigration(): Promise<void> {
    await this.click(testIds.migration.run);

    await expect(this.page.getByTestId(testIds.migration.continue)).toBeVisible(TIMEOUT_MIGRATION);
  }

  async exportData({ clientNames }: { clientNames: string[] }): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/settings/organization/export`);

    await this.click(testIds.organizations.export);

    const downloadLink = this.page.getByTestId(testIds.organizations.exportDownload);

    await expect(downloadLink).toBeVisible(TIMEOUT_EXPORT);

    const [download] = await Promise.all([
      this.page.waitForEvent("download"),
      downloadLink.click(),
    ]);

    expect(download.suggestedFilename()).toMatch(/^export-[^/]+\.tar\.gz$/);

    const archive = gunzipSync(await readFile(await download.path())).toString("utf-8");

    expect(archive).toContain("billing/clients.json");
    expect(archive).toContain("ledger/journal_entries.json");
    clientNames.forEach((clientName) => expect(archive).toContain(clientName));
  }

  async assertClients({ names, notNames }: { names: string[]; notNames: string[] }): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/billing/clients`);

    for (const name of names) {
      await expect(this.page.getByText(name, { exact: true })).toBeVisible();
    }

    for (const name of notNames) {
      await expect(this.page.getByText(name, { exact: true })).toBeHidden();
    }
  }

  async assertBalanceSheet({ totalInCents }: { totalInCents: number }): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/accounting/reports/balance-sheet`);

    const total = this.page.getByTestId(testIds.reports.totalLiabilitiesEquity);

    await expect(total).toBeVisible();
    await expect(this.page.getByTestId(testIds.reports.notBalanced)).toBeHidden();

    expect(toCents(await total.innerText())).toBe(totalInCents);
  }

  async assertIncomeStatement({ resultInCents }: { resultInCents: number }): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/accounting/reports/income-statement`);

    const result = this.page.getByTestId(testIds.reports.result);

    await expect(result).toBeVisible();

    expect(toCents(await result.innerText())).toBe(resultInCents);
  }

  async openAccountLedger(): Promise<void> {
    await this.page.goto(`${this.#organizationPath}/accounting/reports/account-ledger`);

    await expect(this.page.getByTestId(testIds.accountLedger.posting).first()).toBeVisible();
  }
}
