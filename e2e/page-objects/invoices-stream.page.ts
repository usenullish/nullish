import { expect, type Locator, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import type { TestId } from "../../packages/client/app/kit/tests/test-id";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_LONG } from "../_e2e.constants";
import { InvoicesPage } from "./invoices.page";

export class InvoicesStreamPage extends InvoicesPage {
  #invoiceTab: Option<Page>;
  #journalTab: Option<Page>;

  async openInvoiceInOtherTab(): Promise<void> {
    this.#invoiceTab = await this.openConnectedTab({ url: this.page.url() });
  }

  async openJournalInOtherTab(): Promise<void> {
    this.#journalTab = await this.openConnectedTab({
      url: `${this.organizationUrl}/accounting/journal`,
    });
  }

  async assertDraftInOtherTab(): Promise<void> {
    await expect(this.#inInvoiceTab(testIds.invoices.addLine)).toBeVisible(TIMEOUT_LONG);
  }

  async assertNotDraftInOtherTab(): Promise<void> {
    await expect(this.#inInvoiceTab(testIds.invoices.addLine)).toHaveCount(0, TIMEOUT_LONG);
  }

  async assertNoLineInOtherTab(): Promise<void> {
    await expect(this.#inInvoiceTab(testIds.lines.line)).toHaveCount(0, TIMEOUT_LONG);
  }

  async assertLineInOtherTab({ description }: { description: string }): Promise<void> {
    await expect(this.#inInvoiceTab(testIds.lines.line)).toHaveCount(1, TIMEOUT_LONG);
    await expect(this.#inInvoiceTab(testIds.lines.line)).toContainText(description, TIMEOUT_LONG);
  }

  async assertNoPostingInOtherTab(): Promise<void> {
    await expect(this.#postingsInOtherTab()).toHaveCount(0, TIMEOUT_LONG);
  }

  async assertPostingsInOtherTab(): Promise<void> {
    await expect(this.#postingsInOtherTab()).toHaveCount(1, TIMEOUT_LONG);
  }

  async assertStaleInvoiceRefused({
    stale,
    current,
  }: {
    stale: string;
    current: string;
  }): Promise<void> {
    await this.click(testIds.invoices.actions);
    await this.click(testIds.invoices.edit);

    await this.assertStaleSaveRefused({
      input: testIds.invoices.dueOn,
      save: testIds.invoices.save,
      stale,
      current,
    });
  }

  #inInvoiceTab(testId: TestId): Locator {
    assertNonNullish(this.#invoiceTab);

    return this.#invoiceTab.getByTestId(testId);
  }

  #postingsInOtherTab(): Locator {
    assertNonNullish(this.#journalTab);

    return this.#journalTab.getByTestId(testIds.journal.posting);
  }
}
