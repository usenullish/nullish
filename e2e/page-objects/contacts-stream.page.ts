import { expect, type Locator, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_LONG } from "../_e2e.constants";
import { ClientsPage } from "./clients.page";

export class ContactsStreamPage extends ClientsPage {
  #otherTab: Option<Page>;

  async openContactsInOtherTab(): Promise<void> {
    this.#otherTab = await this.openConnectedTab({ url: this.page.url() });
  }

  async assertContactInOtherTab({ lastName }: { lastName: string }): Promise<void> {
    await expect(this.#contactsInOtherTab()).toHaveCount(1, TIMEOUT_LONG);
    await expect(this.#contactsInOtherTab()).toContainText(lastName, TIMEOUT_LONG);
  }

  async assertNoContactInOtherTab(): Promise<void> {
    await expect(this.#contactsInOtherTab()).toHaveCount(0, TIMEOUT_LONG);
  }

  #contactsInOtherTab(): Locator {
    assertNonNullish(this.#otherTab);

    return this.#otherTab.getByTestId(testIds.contacts.contact);
  }
}
