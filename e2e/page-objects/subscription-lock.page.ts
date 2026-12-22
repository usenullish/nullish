import { expect } from "@playwright/test";
import { SignInPage } from "./sign-in.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";

export class SubscriptionLockPage extends SignInPage {
  async openPath({ path }: { path: `/${string}` }): Promise<void> {
    const [, organizationId] = /\/orgs\/([^/]+)/.exec(new URL(this.page.url()).pathname) ?? [];

    assertNonNullish(organizationId);

    const url = `/orgs/${organizationId}${path}`;

    await this.page.goto(url);

    await expect(this.page).toHaveURL(url);
  }

  async assertLocked(): Promise<void> {
    await expect(this.page.getByTestId(testIds.organizations.locked)).toBeVisible();
    await expect(this.page.getByTestId(testIds.organizations.seePlans)).toBeVisible();
  }

  async assertErrorVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.errors.page)).toBeVisible();
  }

  async backToOrganizations(): Promise<void> {
    await this.click(testIds.organizations.backToOrganizations);

    await expect(this.page).toHaveURL(/\/orgs$/);
  }

  async assertGraceBannerVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.organizations.grace)).toBeVisible();
  }

  async assertOnlyDeletedBannerVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.organizations.deleted)).toBeVisible();
    await expect(this.page.getByTestId(testIds.organizations.grace)).toHaveCount(0);
  }
}
