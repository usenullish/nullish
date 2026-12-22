import { expect } from "@playwright/test";
import { SignInPage } from "./sign-in.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";

export class SubscriptionEndingPage extends SignInPage {
  async openSubscription(): Promise<void> {
    await this.click(`${testIds.navigation.organization}-subscription`);

    await this.assertDetailsVisible();
  }

  async gotoOrganizations(): Promise<void> {
    await this.page.goto("/orgs");
  }

  async renew(): Promise<void> {
    await this.click(testIds.subscription.renew);

    await this.assertDetailsVisible();
  }

  async assertEndingBannerVisible(): Promise<void> {
    await expect(this.page.getByTestId(testIds.subscription.renew)).toBeVisible();
  }

  async assertEndingBannerHidden(): Promise<void> {
    await expect(this.page.getByTestId(testIds.subscription.renew)).toHaveCount(0);
  }

  async assertDetailsVisible(): Promise<void> {
    await expect(this.page).toHaveURL(/\/orgs\/[^/]+\/subscription\/details$/);
    await expect(this.page.getByTestId(testIds.subscription.endsOn)).toBeVisible();
  }
}
