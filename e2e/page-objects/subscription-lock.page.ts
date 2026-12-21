import { expect } from "@playwright/test";
import { SignInPage } from "./sign-in.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";

export class SubscriptionLockPage extends SignInPage {
  async openNewEmployee(): Promise<void> {
    const [, organizationId] = /\/orgs\/([^/]+)/.exec(new URL(this.page.url()).pathname) ?? [];

    assertNonNullish(organizationId);

    await this.page.goto(`/orgs/${organizationId}/payroll/employees/new`);
  }

  async assertLocked(): Promise<void> {
    await expect(this.page.getByTestId(testIds.organizations.locked)).toBeVisible();
    await expect(this.page.getByTestId(testIds.organizations.seePlans)).toBeVisible();
  }

  async backToOrganizations(): Promise<void> {
    await this.click(testIds.organizations.backToOrganizations);

    await expect(this.page).toHaveURL(/\/orgs$/);
  }

  async assertGraceBannerVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.organizations.grace)).toBeVisible();
  }
}
