import { expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { OnboardingPage } from "./onboarding.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const FIXTURES = join(process.cwd(), "e2e", "fixtures", "banking");

export class BankingPage extends OnboardingPage {
  async createBankRelation({
    name,
    iban,
    accountCode,
  }: {
    name: string;
    iban: string;
    accountCode: string;
  }): Promise<void> {
    await this.click(`${testIds.onboarding.task}-bankRelation`);

    await expect(this.page).toHaveURL(/\/banking\/new$/);

    await this.page.getByTestId(testIds.bankRelations.name).fill(name);
    await this.page.getByTestId(testIds.bankRelations.iban).fill(iban);

    await this.page
      .getByTestId(testIds.bankRelations.account)
      .getByRole("combobox")
      .fill(accountCode);
    await this.page.getByRole("option").first().click();

    await this.click(testIds.bankRelations.create);

    await expect(this.page).toHaveURL(/\/banking\/[0-9a-f-]{36}$/);
  }

  async uploadStatement({ file }: { file: string }): Promise<void> {
    await this.click(testIds.bankRelations.upload);

    await this.page
      .getByTestId(testIds.bankRelations.file)
      .locator("input[type=file]")
      .setInputFiles(join(FIXTURES, file));

    await this.click(testIds.bankRelations.uploadFile);
  }

  async uploadStatementOfYear({ file, year }: { file: string; year: number }): Promise<void> {
    const template = await readFile(join(FIXTURES, file), "utf8");

    await this.click(testIds.bankRelations.upload);

    await this.page
      .getByTestId(testIds.bankRelations.file)
      .locator("input[type=file]")
      .setInputFiles({
        name: file,
        mimeType: "text/xml",
        buffer: Buffer.from(template.replaceAll("{{year}}", `${year}`)),
      });

    await this.click(testIds.bankRelations.uploadFile);
  }

  async assertStatementPreview({
    movements,
    received,
    paid,
    balance,
  }: {
    movements: string;
    received: string;
    paid: string;
    balance: string;
  }): Promise<void> {
    await expect(this.page.getByTestId(testIds.bankRelations.previewMovements)).toContainText(
      movements,
      TIMEOUT_AVERAGE,
    );
    await expect(this.page.getByTestId(testIds.bankRelations.previewReceived)).toContainText(
      received,
    );
    await expect(this.page.getByTestId(testIds.bankRelations.previewPaid)).toContainText(paid);
    await expect(this.page.getByTestId(testIds.bankRelations.previewBalance)).toContainText(
      balance,
    );
  }

  async importStatement(): Promise<void> {
    await this.click(testIds.bankRelations.importFile);

    await expect(this.page).toHaveURL(/\/banking\/[^/]+\/reconcile$/);
  }

  async assertMovementToReconcile({ bankReference }: { bankReference: string }): Promise<void> {
    await expect(this.page.getByTestId(testIds.bankMovements.details)).toContainText(
      bankReference,
      TIMEOUT_AVERAGE,
    );
  }

  async bookPayslipMovement({ bankReference }: { bankReference: string }): Promise<void> {
    const movement = this.page
      .getByTestId(testIds.bankMovements.payslip)
      .filter({ hasText: bankReference });

    await expect(movement).toBeVisible(TIMEOUT_AVERAGE);

    await movement.getByTestId(testIds.bankMovements.bookPayslip).click();

    await expect(movement).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  async ignoreLastMovement({ bankReference }: { bankReference: string }): Promise<void> {
    const movement = this.page
      .getByTestId(testIds.bankMovements.account)
      .filter({ hasText: bankReference });

    await expect(movement).toBeVisible(TIMEOUT_AVERAGE);

    await movement.getByTestId(testIds.bankMovements.ignore).click();
    await this.click(`${testIds.bankMovements.ignore}-confirm`);

    await expect(this.page).toHaveURL(/\/banking\/[0-9a-f-]{36}\?status=unreconciled$/);
  }
}
