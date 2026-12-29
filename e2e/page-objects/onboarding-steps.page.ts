import { expect, type Page } from "@playwright/test";
import { assertNonNullish } from "../../packages/common/src/asserts/nullish";
import type { Option } from "../../packages/common/src/option";
import type { TestId } from "../../packages/client/app/kit/tests/test-id";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { EVENTS_URL, TIMEOUT_AVERAGE } from "../_e2e.constants";
import { BankingPage } from "./banking.page";

type OnboardingTask = "client" | "invoice" | "bankRelation";

export class OnboardingStepsPage extends BankingPage {
  #organizationUrl: Option<string>;

  rememberOrganization(): void {
    const [organizationUrl] = /^.*\/orgs\/[^/?]+/.exec(this.page.url()) ?? [];

    assertNonNullish(organizationUrl);

    this.#organizationUrl = organizationUrl;
  }

  protected get organizationUrl(): string {
    assertNonNullish(this.#organizationUrl);

    return this.#organizationUrl;
  }

  protected async openConnectedTab({ url }: { url: string }): Promise<Page> {
    const tab = await this.context.newPage();

    const connected = tab.waitForResponse((response) => EVENTS_URL.test(response.url()));

    await tab.goto(url);

    expect((await connected).ok()).toBeTruthy();

    return tab;
  }

  protected async assertStaleSaveRefused({
    input,
    save,
    stale,
    current,
  }: {
    input: TestId;
    save: TestId;
    stale: string;
    current: string;
  }): Promise<void> {
    await expect(this.page).toHaveURL(/\/edit$/);

    const staleTab = await this.openConnectedTab({ url: this.page.url() });
    await staleTab.getByTestId(input).fill(stale);

    const reloaded = staleTab.waitForResponse((response) =>
      new URL(response.url()).pathname.endsWith("/edit.data"),
    );

    await this.page.getByTestId(input).fill(current);
    await this.click(save);

    await expect(this.page).not.toHaveURL(/\/edit$/, TIMEOUT_AVERAGE);

    await (await reloaded).finished();

    await expect(staleTab.getByTestId(input)).toHaveValue(stale);

    const saved = staleTab.waitForResponse((response) => response.request().method() === "PATCH");

    await staleTab.getByTestId(save).click();

    expect((await saved).status()).toBe(409);

    await staleTab.close();
  }

  async openHome(): Promise<void> {
    await this.page.goto(this.organizationUrl);
  }

  async assertTasksOpen({ tasks }: { tasks: OnboardingTask[] }): Promise<void> {
    for (const task of tasks) {
      await expect(this.page.getByTestId(`${testIds.onboarding.task}-${task}`)).toBeVisible(
        TIMEOUT_AVERAGE,
      );
    }
  }

  async assertTasksClosed({ tasks }: { tasks: OnboardingTask[] }): Promise<void> {
    for (const task of tasks) {
      await expect(this.page.getByTestId(`${testIds.onboarding.task}-${task}`)).toHaveCount(0);
    }
  }

  async createClient({ name }: { name: string }): Promise<void> {
    await this.click(`${testIds.onboarding.task}-client`);

    await expect(this.page).toHaveURL(/\/billing\/clients\/new$/);

    await this.page.getByTestId(testIds.clients.name).fill(name);
    await this.click(testIds.clients.create);

    await expect(this.page).toHaveURL(/\/billing\/clients\/[0-9a-f-]{36}$/);
  }

  async startInvoice({ clientName }: { clientName: string }): Promise<void> {
    await this.click(`${testIds.onboarding.task}-invoice`);

    await expect(this.page).toHaveURL(/\/billing\/invoices\/new$/);

    await this.page.getByTestId(testIds.invoices.client).getByRole("combobox").fill(clientName);
    await this.page.getByRole("option", { name: clientName }).click();
  }

  async submitInvoice(): Promise<void> {
    await this.click(testIds.invoices.create);

    await expect(this.page).toHaveURL(/\/billing\/invoices\/[0-9a-f-]{36}$/);
  }

  async createInvoice({ clientName }: { clientName: string }): Promise<void> {
    await this.startInvoice({ clientName });

    await this.submitInvoice();
  }

  async assertChatOnHome(): Promise<void> {
    await expect(this.page.getByTestId(testIds.chat.prompt)).toBeVisible(TIMEOUT_AVERAGE);
    await this.assertTasksClosed({
      tasks: ["client", "invoice", "bankRelation"],
    });
  }
}
