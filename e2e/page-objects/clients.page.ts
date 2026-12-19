import { expect, type Locator } from "@playwright/test";
import { OnboardingStepsPage } from "./onboarding-steps.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const CLIENT_URL = /\/billing\/clients\/[0-9a-f-]{36}$/;
const CONTACTS_URL = /\/billing\/clients\/[0-9a-f-]{36}\/contacts$/;
const BILLING_SETTINGS_URL = /\/billing\/clients\/[0-9a-f-]{36}\/billing-settings$/;

export class ClientsPage extends OnboardingStepsPage {
  async openDetailsTab(): Promise<void> {
    await this.click(`${testIds.clients.tab}-details`);

    await expect(this.page).toHaveURL(CLIENT_URL);
  }

  async openContactsTab(): Promise<void> {
    await this.click(`${testIds.clients.tab}-contacts`);

    await expect(this.page).toHaveURL(CONTACTS_URL);
  }

  async addContact({
    firstName,
    lastName,
  }: {
    firstName: string;
    lastName: string;
  }): Promise<void> {
    await this.click(testIds.contacts.add);

    await expect(this.page).toHaveURL(/\/billing\/clients\/[0-9a-f-]{36}\/contacts\/new$/);

    await this.page.getByTestId(testIds.contacts.firstName).fill(firstName);
    await this.page.getByTestId(testIds.contacts.lastName).fill(lastName);

    await this.click(testIds.contacts.create);

    await expect(this.page).toHaveURL(CONTACTS_URL);
  }

  async editContact({ lastName }: { lastName: string }): Promise<void> {
    await this.click(testIds.contacts.actions);
    await this.click(testIds.contacts.edit);

    await expect(this.page).toHaveURL(
      /\/billing\/clients\/[0-9a-f-]{36}\/contacts\/[0-9a-f-]{36}\/edit$/,
    );

    await this.page.getByTestId(testIds.contacts.lastName).fill(lastName);

    await this.click(testIds.contacts.save);

    await expect(this.page).toHaveURL(CONTACTS_URL);
  }

  async deleteContact(): Promise<void> {
    await this.click(testIds.contacts.actions);
    await this.click(testIds.contacts.delete);
    await this.click(`${testIds.contacts.delete}-confirm`);
  }

  async assertContact({ name }: { name: string[] }): Promise<void> {
    const contact = this.page.getByTestId(testIds.contacts.contact);

    await expect(contact).toHaveCount(1, TIMEOUT_AVERAGE);

    for (const part of name) {
      await expect(contact).toContainText(part, TIMEOUT_AVERAGE);
    }
  }

  async assertNoContact(): Promise<void> {
    await expect(this.page.getByTestId(testIds.contacts.contact)).toHaveCount(0, TIMEOUT_AVERAGE);
  }

  async openBillingSettingsTab(): Promise<void> {
    await this.click(`${testIds.clients.tab}-billing-settings`);

    await expect(this.page).toHaveURL(BILLING_SETTINGS_URL);
  }

  async saveBillingSettings({
    paymentTermDays,
    accountCode,
  }: {
    paymentTermDays: string;
    accountCode: string;
  }): Promise<void> {
    await this.#paymentTermDays().fill(paymentTermDays);
    await this.#incomeAccount().fill(accountCode);
    await this.page.getByRole("option").first().click();

    await this.#submitBillingSettings();
  }

  async saveBankRelation({ name }: { name: string }): Promise<void> {
    await this.click(testIds.clientBillingSettings.bankRelation);
    await this.page.getByRole("option", { name, exact: true }).click();

    await this.#submitBillingSettings();
  }

  async assertPdfBankRelation({ name }: { name: string }): Promise<void> {
    await this.click(testIds.invoices.actions);
    await this.click(testIds.invoices.pdf);

    await expect(this.page).toHaveURL(/\/billing\/invoices\/[0-9a-f-]{36}\/pdf$/);

    await expect(this.page.getByTestId(testIds.invoices.pdfBankRelation)).toContainText(
      name,
      TIMEOUT_AVERAGE,
    );
  }

  async clearBillingSettings(): Promise<void> {
    await this.#paymentTermDays().fill("");
    await this.#incomeAccount().fill("");

    await this.#submitBillingSettings();
  }

  async assertBillingSettings({
    paymentTermDays,
    accountCode,
  }: {
    paymentTermDays: string;
    accountCode: string;
  }): Promise<void> {
    await this.#reopenBillingSettingsTab();

    await expect(this.#paymentTermDays()).toHaveValue(paymentTermDays, TIMEOUT_AVERAGE);
    await expect(this.#incomeAccount()).toHaveValue(
      new RegExp(`^${accountCode} · `),
      TIMEOUT_AVERAGE,
    );
  }

  async assertNoBillingSettings(): Promise<void> {
    await this.#reopenBillingSettingsTab();

    await expect(this.#paymentTermDays()).toHaveValue("", TIMEOUT_AVERAGE);
    await expect(this.#incomeAccount()).toHaveValue("", TIMEOUT_AVERAGE);
  }

  async assertInvoicePrefilled({
    paymentTermDays,
    accountCode,
  }: {
    paymentTermDays: string;
    accountCode: string;
  }): Promise<void> {
    const dueOn = new Date(await this.page.getByTestId(testIds.invoices.issueOn).inputValue());
    dueOn.setUTCDate(dueOn.getUTCDate() + Number(paymentTermDays));

    await expect(this.page.getByTestId(testIds.invoices.dueOn)).toHaveValue(
      dueOn.toISOString().slice(0, 10),
      TIMEOUT_AVERAGE,
    );

    await this.page.getByTestId(testIds.invoices.settings).click();

    await expect(
      this.page.getByTestId(testIds.invoices.incomeAccount).getByRole("combobox"),
    ).toHaveValue(new RegExp(`^${accountCode} · `), TIMEOUT_AVERAGE);
  }

  async #reopenBillingSettingsTab(): Promise<void> {
    await this.openDetailsTab();
    await this.openBillingSettingsTab();
  }

  #paymentTermDays(): Locator {
    return this.page.getByTestId(testIds.clientBillingSettings.paymentTermDays);
  }

  #incomeAccount(): Locator {
    return this.page.getByTestId(testIds.clientBillingSettings.incomeAccount).getByRole("combobox");
  }

  async #submitBillingSettings(): Promise<void> {
    const saved = this.page.waitForResponse(
      (response) =>
        response.url().includes("billing-settings") &&
        ["POST", "PATCH"].includes(response.request().method()),
    );

    await this.click(testIds.clientBillingSettings.save);

    expect((await saved).ok()).toBeTruthy();
  }
}
