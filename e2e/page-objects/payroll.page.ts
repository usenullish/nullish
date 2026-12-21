import { expect } from "@playwright/test";
import { JournalPage } from "./journal.page";
import { toCents } from "./payslips.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import type { OrganizationContribution } from "../../packages/schema/src/db/constants/contributions";
import type { WageTypeContribution } from "../../packages/schema/src/db/constants/wage-types";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

interface SalaryDeclarationLine {
  lastName: string;
  salaryInCents: number;
}

interface InsuranceDeclarationLine extends SalaryDeclarationLine {
  insurance: string;
}

interface InsuranceDeclarationTotal {
  label: string;
  value: number;
}

export class PayrollPage extends JournalPage {
  async assertSalaryDeclaration({
    year,
    lines,
    socialSecurityInCents,
    unemploymentInsuranceInCents,
    unemploymentInsuranceAboveMaxInCents,
    familyAllowanceInCents,
  }: {
    year: number;
    lines: SalaryDeclarationLine[];
    socialSecurityInCents: number;
    unemploymentInsuranceInCents: number;
    unemploymentInsuranceAboveMaxInCents: number;
    familyAllowanceInCents: number;
  }): Promise<void> {
    await this.page.goto(
      `${this.organizationPath}/payroll/reports/salary-declaration?year=${year}`,
    );

    await expect
      .poll(async () => {
        const rows = await this.#declarationRows();

        return rows.map((cells) => ({
          lastName: cells[1],
          salaryInCents: toCents(cells.at(-1) ?? ""),
        }));
      }, TIMEOUT_AVERAGE)
      .toEqual(lines);

    await this.assertAmount({
      testId: testIds.declarations.socialSecurity,
      cents: socialSecurityInCents,
    });
    await this.assertAmount({
      testId: testIds.declarations.unemploymentInsurance,
      cents: unemploymentInsuranceInCents,
    });
    await this.assertAmount({
      testId: testIds.declarations.unemploymentInsuranceAboveMax,
      cents: unemploymentInsuranceAboveMaxInCents,
    });
    await this.assertAmount({
      testId: testIds.declarations.familyAllowance,
      cents: familyAllowanceInCents,
    });
  }

  async assertInsuranceDeclaration({
    year,
    insurance,
    lines,
    totals,
  }: {
    year: number;
    insurance: OrganizationContribution | WageTypeContribution;
    lines: InsuranceDeclarationLine[];
    totals: InsuranceDeclarationTotal[];
  }): Promise<void> {
    await this.page.goto(
      `${this.organizationPath}/payroll/reports/insurance-declaration?year=${year}&insurance=${insurance}`,
    );

    await expect
      .poll(async () => {
        const rows = await this.#declarationRows();

        return rows.map((cells) => ({
          lastName: cells[1],
          insurance: cells.at(-2),
          salaryInCents: toCents(cells.at(-1) ?? ""),
        }));
      }, TIMEOUT_AVERAGE)
      .toEqual(lines);

    await expect
      .poll(async () => {
        const insuranceTotals = this.page.getByTestId(testIds.declarations.insuranceTotals);

        const labels = await insuranceTotals.locator("dt").allInnerTexts();
        const values = await insuranceTotals.locator("dd").allInnerTexts();

        return labels.map((label, i) => ({ label, value: toCents(values[i] ?? "") }));
      }, TIMEOUT_AVERAGE)
      .toEqual(totals);
  }

  async editSalaryCertificate({ remarks }: { remarks: string }): Promise<void> {
    await this.click(testIds.salaryCertificates.actions);
    await this.click(testIds.salaryCertificates.edit);

    await expect(this.page).toHaveURL(/\/certificates\/[0-9a-f-]{36}\/edit$/);

    await this.page.getByTestId(testIds.salaryCertificates.remarks).fill(remarks);

    await this.click(testIds.salaryCertificates.save);

    await expect(this.page).toHaveURL(/\/certificates$/);
  }

  async issueSalaryCertificate(): Promise<void> {
    await this.click(testIds.salaryCertificates.actions);
    await this.click(testIds.salaryCertificates.issue);
    await this.click(`${testIds.salaryCertificates.issue}-confirm`);
  }

  async assertSalaryCertificate({ year, status }: { year: number; status: string }): Promise<void> {
    const certificate = this.page.getByTestId(testIds.salaryCertificates.certificate);

    await expect(certificate).toHaveCount(1, TIMEOUT_AVERAGE);
    await expect(certificate).toContainText(`${year}`);
    await expect(certificate).toContainText(status, TIMEOUT_AVERAGE);
  }

  async printSalaryCertificate(): Promise<void> {
    await this.click(testIds.salaryCertificates.actions);
    await this.click(testIds.salaryCertificates.print);

    await expect(this.page).toHaveURL(/\/certificates\/\d{4}\/pdf$/);

    await this.click(testIds.salaryCertificates.submitPrint);

    await this.assertPdf({ testId: testIds.salaryCertificates.download });
  }

  async #declarationRows(): Promise<string[][]> {
    const lines = await this.page.getByTestId(testIds.declarations.line).all();

    return await Promise.all(lines.map((line) => line.getByRole("cell").allInnerTexts()));
  }
}
