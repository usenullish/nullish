import { expect, type Locator, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE, TIMEOUT_LONG } from "../_e2e.constants";
import { OnboardingStepsPage } from "./onboarding-steps.page";

const EVENTS_URL = /\/organizations\/[0-9a-f-]{36}\/events$/;

export class ClientsStreamPage extends OnboardingStepsPage {
  #otherTab: Option<Page>;

  async openClientsInOtherTab(): Promise<void> {
    const otherTab = await this.context.newPage();

    const connected = otherTab.waitForResponse((response) => EVENTS_URL.test(response.url()));

    await otherTab.goto(`${this.organizationUrl}/billing/clients`);

    expect((await connected).ok()).toBeTruthy();

    this.#otherTab = otherTab;
  }

  async renameClient({ name }: { name: string }): Promise<void> {
    await this.click(testIds.clients.edit);

    await expect(this.page).toHaveURL(/\/billing\/clients\/[0-9a-f-]{36}\/edit$/);

    await this.page.getByTestId(testIds.clients.name).fill(name);
    await this.click(testIds.clients.save);

    await expect(this.page).toHaveURL(/\/billing\/clients\/[0-9a-f-]{36}$/, TIMEOUT_AVERAGE);
  }

  async deleteClient(): Promise<void> {
    await this.click(testIds.clients.delete);
    await this.click(`${testIds.clients.delete}-confirm`);

    await expect(this.page).toHaveURL(/\/billing\/clients$/, TIMEOUT_AVERAGE);
  }

  async assertClientInOtherTab({ name }: { name: string }): Promise<void> {
    await expect(this.#clientsInOtherTab()).toHaveCount(1, TIMEOUT_LONG);
    await expect(this.#clientsInOtherTab()).toContainText(name, TIMEOUT_LONG);
  }

  async assertNoClientInOtherTab(): Promise<void> {
    await expect(this.#clientsInOtherTab()).toHaveCount(0, TIMEOUT_LONG);
  }

  #clientsInOtherTab(): Locator {
    assertNonNullish(this.#otherTab);

    return this.#otherTab.getByTestId(testIds.clients.client);
  }
}
