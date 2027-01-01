import { expect, type Locator, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE, TIMEOUT_LONG } from "../_e2e.constants";
import { OnboardingStepsPage } from "./onboarding-steps.page";

export class JournalStreamPage extends OnboardingStepsPage {
  #otherTab: Option<Page>;

  async openJournalInOtherTab(): Promise<void> {
    this.#otherTab = await this.openConnectedTab({
      url: `${this.organizationUrl}/accounting/journal`,
    });
  }

  async createEntry({
    reference,
    debitAccountCode,
    creditAccountCode,
    amount,
  }: {
    reference: string;
    debitAccountCode: string;
    creditAccountCode: string;
    amount: string;
  }): Promise<void> {
    await this.page.goto(`${this.organizationUrl}/accounting/journal/new`);

    await this.page.getByTestId(testIds.journal.reference).fill(reference);

    const accounts = this.page.getByTestId(testIds.journal.line).getByRole("combobox");

    await accounts.nth(0).fill(debitAccountCode);
    await this.page.getByRole("option").first().click();

    await accounts.nth(1).fill(creditAccountCode);
    await this.page.getByRole("option").first().click();

    await this.page.getByTestId(testIds.journal.amount).fill(amount);

    await this.click(testIds.journal.create);

    await expect(this.page).toHaveURL(/\/accounting\/journal$/, TIMEOUT_AVERAGE);
  }

  async assertStaleEntryRefused({
    stale,
    current,
  }: {
    stale: string;
    current: string;
  }): Promise<void> {
    await this.click(testIds.journal.actions);
    await this.click(testIds.journal.edit);

    await this.assertStaleSaveRefused({
      input: testIds.journal.reference,
      save: testIds.journal.save,
      stale,
      current,
    });
  }

  async assertNoEntryInOtherTab(): Promise<void> {
    await expect(this.#postingsInOtherTab()).toHaveCount(0, TIMEOUT_LONG);
  }

  async assertEntryInOtherTab({ reference }: { reference: string }): Promise<void> {
    await expect(this.#postingsInOtherTab()).toHaveCount(1, TIMEOUT_LONG);
    await expect(this.#postingsInOtherTab().first()).toContainText(reference, TIMEOUT_LONG);
  }

  #postingsInOtherTab(): Locator {
    assertNonNullish(this.#otherTab);

    return this.#otherTab.getByTestId(testIds.journal.posting);
  }
}
