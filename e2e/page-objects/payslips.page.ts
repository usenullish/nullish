import { expect, type Locator } from "@playwright/test";
import { PayrollInsurancesPage } from "./payroll-insurances.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import type { TestId } from "../../packages/client/app/kit/tests/test-id";
import type { PayslipContributionPayer } from "../../packages/schema/src/db/constants/contributions";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const BATCH_URL = /\/payroll\/payslips\/[0-9a-f-]{36}$/;
const PAYSLIP_URL = /\/payroll\/payslips\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/;

const TIMEOUT_JOB = { timeout: 60_000 };

export const toCents = (text: string): number => Number(text.replace(/[^\d-]/g, ""));

export class PayslipsPage extends PayrollInsurancesPage {
  async openBatches(): Promise<void> {
    await this.page.goto(`${this.organizationPath}/payroll/payslips`);
  }

  async openBatch({ month }: { month: string }): Promise<void> {
    await this.openBatches();

    await this.#batch({ month }).getByTestId(testIds.batches.actions).click();
    await this.click(testIds.batches.open);

    await expect(this.page).toHaveURL(BATCH_URL);
  }

  async generatePayslips({
    month,
    exchangeRate,
  }: {
    month: number;
    exchangeRate: string;
  }): Promise<void> {
    await this.openBatches();

    await this.click(testIds.batches.generate);

    await expect(this.page).toHaveURL(/\/payroll\/payslips\/new$/);

    await this.click(testIds.batches.month);
    await this.click(`${testIds.batches.month}-${month}`);
    await this.click(testIds.batches.submit);

    await this.page.getByTestId(testIds.batches.exchangeRate).fill(exchangeRate);
    await this.click(testIds.batches.submit);

    await this.#openJobResult({ testId: testIds.batches.openGenerated });
  }

  async addMissingPayslips(): Promise<void> {
    await this.click(testIds.batches.moreActions);
    await this.click(testIds.batches.addMissing);

    await expect(this.page).toHaveURL(/\/add-missing$/);

    await this.click(testIds.batches.submit);

    await this.#openJobResult({ testId: testIds.batches.openGenerated });
  }

  async finalizeBatch(): Promise<void> {
    await this.click(testIds.batches.finalize);

    await expect(this.page).toHaveURL(/\/finalize$/);

    await this.click(testIds.batches.submitFinalize);

    await this.#openJobResult({ testId: testIds.batches.openFinalized });
  }

  async carryOverBatch(): Promise<void> {
    await this.click(testIds.batches.moreActions);
    await this.click(testIds.batches.carryOver);

    await this.click(testIds.payslips.selectAll);
    await this.click(testIds.batches.continue);
    await this.click(`${testIds.batches.carryOver}-confirm`);
  }

  async deleteBatch({ month }: { month: string }): Promise<void> {
    await this.openBatches();

    await this.#batch({ month }).getByTestId(testIds.batches.actions).click();
    await this.click(testIds.batches.delete);
    await this.click(`${testIds.batches.delete}-confirm`);

    await expect(this.#batch({ month })).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  async assertBatches({ months }: { months: string[] }): Promise<void> {
    await this.openBatches();

    await expect(this.page.getByTestId(testIds.batches.batch)).toHaveCount(
      months.length,
      TIMEOUT_AVERAGE,
    );

    for (const month of months) {
      await expect(this.#batch({ month })).toBeVisible();
    }
  }

  async assertBatch({
    status,
    payslips,
    grossInCents,
    toPayInCents,
  }: {
    status: string;
    payslips: number;
    grossInCents: number;
    toPayInCents: number;
  }): Promise<void> {
    await expect(this.page.getByTestId(testIds.batches.status)).toHaveText(status, TIMEOUT_AVERAGE);
    await expect(this.page.getByTestId(testIds.payslips.payslip)).toHaveCount(
      payslips,
      TIMEOUT_AVERAGE,
    );

    await this.assertAmount({ testId: testIds.batches.gross, cents: grossInCents });
    await this.assertAmount({ testId: testIds.batches.toPay, cents: toPayInCents });
  }

  async assertPayslip({
    lastName,
    status,
    grossInCents,
    toPayInCents,
  }: {
    lastName: string;
    status: string;
    grossInCents: number;
    toPayInCents: number;
  }): Promise<void> {
    await expect
      .poll(async () => {
        const cells = await this.#payslip({ lastName }).getByRole("cell").allInnerTexts();
        const [gross, toPay, payslipStatus] = cells.slice(-4);

        return {
          gross: toCents(gross ?? ""),
          toPay: toCents(toPay ?? ""),
          status: payslipStatus?.trim(),
        };
      }, TIMEOUT_AVERAGE)
      .toEqual({ gross: grossInCents, toPay: toPayInCents, status });
  }

  async openPayslip({ lastName }: { lastName: string }): Promise<void> {
    await this.#payslip({ lastName }).getByTestId(testIds.payslips.actions).click();
    await this.click(testIds.payslips.open);

    await expect(this.page).toHaveURL(PAYSLIP_URL);
  }

  async deletePayslip({ lastName }: { lastName: string }): Promise<void> {
    await this.#payslip({ lastName }).getByTestId(testIds.payslips.actions).click();
    await this.click(testIds.payslips.delete);
    await this.click(`${testIds.payslips.delete}-confirm`);

    await expect(this.#payslip({ lastName })).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  async assertPayslipStatus({ status }: { status: string }): Promise<void> {
    await expect(this.page.getByTestId(testIds.payslips.status)).toHaveText(
      status,
      TIMEOUT_AVERAGE,
    );
  }

  async assertPayslipLine({
    name,
    employeeInCents,
    employerInCents,
  }: {
    name: string;
    employeeInCents: number;
    employerInCents: number;
  }): Promise<void> {
    await expect
      .poll(async () => {
        const cells = await this.#payslipLine({ name }).getByRole("cell").allInnerTexts();

        return cells.slice(-3, -1).map(toCents);
      }, TIMEOUT_AVERAGE)
      .toEqual([employeeInCents, employerInCents]);
  }

  async assertNoPayslipLine({ name }: { name: string }): Promise<void> {
    await expect(this.page.getByTestId(testIds.payslips.line).first()).toBeVisible(TIMEOUT_AVERAGE);
    await expect(this.#payslipLine({ name })).toHaveCount(0);
  }

  async editPayslipContribution({
    name,
    payer,
    value,
  }: {
    name: string;
    payer: PayslipContributionPayer;
    value: string;
  }): Promise<void> {
    await this.#payslipLine({ name }).getByTestId(testIds.payslipContributions.actions).click();
    await this.click(testIds.payslipContributions.edit);
    await this.click(`${testIds.payslipContributions.edit}-${payer}`);

    await expect(this.page).toHaveURL(/\/edit$/);

    await this.page.getByTestId(testIds.payslipContributions.value).fill(value);

    await this.click(testIds.payslipContributions.save);

    await expect(this.page).toHaveURL(PAYSLIP_URL);
  }

  async payPayslip({ exchangeRate }: { exchangeRate: string }): Promise<void> {
    await this.click(testIds.payslips.pay);

    await expect(this.page).toHaveURL(/\/pay$/);

    await this.page.getByTestId(testIds.currency.exchangeRate).fill(exchangeRate);

    await this.click(testIds.payslips.submitPay);

    await expect(this.page).toHaveURL(PAYSLIP_URL);
  }

  async selectPayslips({ lastNames }: { lastNames: string[] }): Promise<void> {
    for (const lastName of lastNames) {
      await this.#payslip({ lastName }).getByTestId(testIds.payslips.select).click();
    }
  }

  async paySelection(): Promise<void> {
    await this.click(testIds.batches.pay);
    await this.click(testIds.batches.submitPay);

    await this.#closeJob();
  }

  async assertSelectionNotPayable(): Promise<void> {
    await this.click(testIds.batches.pay);

    await expect(this.page.getByTestId(testIds.batches.submitPay)).toBeDisabled(TIMEOUT_AVERAGE);

    await this.page.keyboard.press("Escape");

    await expect(this.page.getByTestId(testIds.batches.submitPay)).toBeHidden(TIMEOUT_AVERAGE);
  }

  async printPayslip(): Promise<void> {
    await this.click(testIds.payslips.print);

    await expect(this.page).toHaveURL(/\/pdf$/);

    await this.click(testIds.payslips.submitPrint);

    await this.assertPdf({ testId: testIds.payslips.download });
  }

  async printBatch(): Promise<void> {
    await this.click(testIds.payslips.selectAll);
    await this.click(testIds.batches.print);
    await this.click(testIds.batches.submitPrint);

    await this.assertPdf({ testId: testIds.payslips.download });

    await this.#closeJob();
  }

  protected async assertPdf({ testId }: { testId: TestId }): Promise<void> {
    const link = this.page.getByTestId(testId);

    await expect(link).toBeVisible(TIMEOUT_JOB);

    const href = await link.getAttribute("href");

    const response = await this.page.request.get(new URL(href ?? "", this.page.url()).href);

    expect(response.ok()).toBeTruthy();
    expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  }

  async #openJobResult({ testId }: { testId: TestId }): Promise<void> {
    await expect(this.page.getByTestId(testId)).toBeVisible(TIMEOUT_JOB);

    await this.click(testId);

    await expect(this.page).toHaveURL(BATCH_URL);
  }

  async #closeJob(): Promise<void> {
    await expect(this.page.getByTestId(testIds.jobs.succeeded)).toBeVisible(TIMEOUT_JOB);

    await this.click(testIds.jobs.close);

    await expect(this.page.getByTestId(testIds.jobs.succeeded)).toBeHidden(TIMEOUT_AVERAGE);
  }

  protected async assertAmount({
    testId,
    cents,
  }: {
    testId: TestId;
    cents: number;
  }): Promise<void> {
    await expect
      .poll(async () => toCents(await this.page.getByTestId(testId).innerText()), TIMEOUT_AVERAGE)
      .toBe(cents);
  }

  #batch({ month }: { month: string }): Locator {
    return this.page.getByTestId(testIds.batches.batch).filter({ hasText: month });
  }

  #payslip({ lastName }: { lastName: string }): Locator {
    return this.page.getByTestId(testIds.payslips.payslip).filter({ hasText: lastName });
  }

  #payslipLine({ name }: { name: string }): Locator {
    return this.page.getByTestId(testIds.payslips.line).filter({ hasText: name });
  }
}
