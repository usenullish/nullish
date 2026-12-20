import { expect } from "@playwright/test";
import { PayrollPage } from "./payroll.page";
import { SignInPage } from "./sign-in.page";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

export class UpgradePage extends PayrollPage {
  override async goto(): Promise<void> {
    await this.page.goto("/sign-in");
  }

  async signIn({ email, password }: { email: string; password: string }): Promise<void> {
    const signInPage = new SignInPage({ page: this.page, context: this.context });

    await signInPage.signIn({ email, password });

    await expect(this.page).toHaveURL(/\/orgs\/[^/]+$/);
  }

  async assertInvoices({
    clientName,
    total,
    statuses,
  }: {
    clientName: string;
    total: string;
    statuses: string[];
  }): Promise<void> {
    await this.page.goto(`${this.organizationPath}/billing/invoices`);

    const invoices = this.page
      .getByRole("row")
      .filter({ hasText: clientName })
      .filter({ hasText: total });

    await expect(invoices).toHaveCount(statuses.length, TIMEOUT_AVERAGE);

    for (const status of statuses) {
      await expect(invoices.filter({ hasText: status })).toHaveCount(1);
    }
  }
}
