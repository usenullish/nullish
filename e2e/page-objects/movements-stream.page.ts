import { expect, type Locator, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_LONG } from "../_e2e.constants";
import { OnboardingStepsPage } from "./onboarding-steps.page";

export class MovementsStreamPage extends OnboardingStepsPage {
  #otherTab: Option<Page>;

  async openReconcileInOtherTab(): Promise<void> {
    this.#otherTab = await this.openConnectedTab({ url: `${this.page.url()}/reconcile` });
  }

  async assertMovementInOtherTab({ bankReference }: { bankReference: string }): Promise<void> {
    await expect(this.#movementsInOtherTab()).toHaveCount(1, TIMEOUT_LONG);
    await expect(this.#movementsInOtherTab()).toContainText(bankReference, TIMEOUT_LONG);
  }

  async assertNoMovementInOtherTab(): Promise<void> {
    await expect(this.#movementsInOtherTab()).toHaveCount(0, TIMEOUT_LONG);
  }

  #movementsInOtherTab(): Locator {
    assertNonNullish(this.#otherTab);

    return this.#otherTab.getByTestId(testIds.bankMovements.details);
  }
}
