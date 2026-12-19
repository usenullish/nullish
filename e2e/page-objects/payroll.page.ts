import { expect } from "@playwright/test";
import { PayslipsPage } from "./payslips.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import type { OrganizationContribution } from "../../packages/schema/src/db/constants/contributions";
import type { WageTypeContribution } from "../../packages/schema/src/db/constants/wage-types";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const RATE_LIMIT_WINDOW_MS = 60_000;

export class PayrollPage extends PayslipsPage {
  async waitForRateLimit(): Promise<void> {
    await this.page.waitForTimeout(RATE_LIMIT_WINDOW_MS);
  }

  async assertSalaryDeclaration({
    year,
    lastNames,
    socialSecurityInCents,
    familyAllowanceInCents,
  }: {
    year: number;
    lastNames: string[];
    socialSecurityInCents: number;
    familyAllowanceInCents: number;
  }): Promise<void> {
    await this.page.goto(
      `${this.organizationPath}/payroll/reports/salary-declaration?year=${year}`,
    );

    await this.#assertDeclarationLines({ lastNames });

    await this.assertAmount({
      testId: testIds.declarations.socialSecurity,
      cents: socialSecurityInCents,
    });
    await this.assertAmount({
      testId: testIds.declarations.familyAllowance,
      cents: familyAllowanceInCents,
    });
  }

  async assertInsuranceDeclaration({
    year,
    insurance,
    lastNames,
  }: {
    year: number;
    insurance: OrganizationContribution | WageTypeContribution;
    lastNames: string[];
  }): Promise<void> {
    await this.page.goto(
      `${this.organizationPath}/payroll/reports/insurance-declaration?year=${year}&insurance=${insurance}`,
    );

    await this.#assertDeclarationLines({ lastNames });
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

  async #assertDeclarationLines({ lastNames }: { lastNames: string[] }): Promise<void> {
    const lines = this.page.getByTestId(testIds.declarations.line);

    await expect(lines).toHaveCount(lastNames.length, TIMEOUT_AVERAGE);

    for (const lastName of new Set(lastNames)) {
      await expect(lines.filter({ hasText: lastName })).toHaveCount(
        lastNames.filter((name) => name === lastName).length,
      );
    }
  }
}
