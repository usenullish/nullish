import { expect } from "@playwright/test";
import { OnboardingStepsPage } from "./onboarding-steps.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const CLIENT_URL = /\/billing\/clients\/[0-9a-f-]{36}$/;
const CONTACTS_URL = /\/billing\/clients\/[0-9a-f-]{36}\/contacts$/;
const PROFILES_URL = /\/billing\/clients\/[0-9a-f-]{36}\/profiles$/;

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

  async openProfilesTab(): Promise<void> {
    await this.click(`${testIds.clients.tab}-profiles`);

    await expect(this.page).toHaveURL(PROFILES_URL);
  }

  async addProfile({
    name,
    paymentTermDays,
    accountCode,
  }: {
    name: string;
    paymentTermDays: string;
    accountCode: string;
  }): Promise<void> {
    await this.click(testIds.profiles.add);

    await expect(this.page).toHaveURL(/\/billing\/clients\/[0-9a-f-]{36}\/profiles\/new$/);

    await this.page.getByTestId(testIds.profiles.name).fill(name);
    await this.page.getByTestId(testIds.profiles.paymentTermDays).fill(paymentTermDays);
    await this.#selectIncomeAccount({ accountCode });

    await this.click(testIds.profiles.create);

    await expect(this.page).toHaveURL(PROFILES_URL);
  }

  async editProfile({
    paymentTermDays,
    accountCode,
  }: {
    paymentTermDays: string;
    accountCode: string;
  }): Promise<void> {
    await this.#openProfileEdit();

    await this.page.getByTestId(testIds.profiles.paymentTermDays).fill(paymentTermDays);
    await this.#selectIncomeAccount({ accountCode });

    await this.click(testIds.profiles.save);

    await expect(this.page).toHaveURL(PROFILES_URL);
  }

  async clearProfile(): Promise<void> {
    await this.#openProfileEdit();

    await this.page.getByTestId(testIds.profiles.paymentTermDays).fill("");
    await this.page.getByTestId(testIds.profiles.incomeAccount).getByRole("combobox").fill("");

    await this.click(testIds.profiles.save);

    await expect(this.page).toHaveURL(PROFILES_URL);
  }

  async #openProfileEdit(): Promise<void> {
    await this.click(testIds.profiles.actions);
    await this.click(testIds.profiles.edit);

    await expect(this.page).toHaveURL(
      /\/billing\/clients\/[0-9a-f-]{36}\/profiles\/[0-9a-f-]{36}\/edit$/,
    );
  }

  async #selectIncomeAccount({ accountCode }: { accountCode: string }): Promise<void> {
    await this.page
      .getByTestId(testIds.profiles.incomeAccount)
      .getByRole("combobox")
      .fill(accountCode);
    await this.page.getByRole("option").first().click();
  }

  async deleteProfile(): Promise<void> {
    await this.click(testIds.profiles.actions);
    await this.click(testIds.profiles.delete);
    await this.click(`${testIds.profiles.delete}-confirm`);
  }

  async assertProfile({
    texts,
    missingTexts = [],
  }: {
    texts: string[];
    missingTexts?: string[];
  }): Promise<void> {
    const profile = this.page.getByTestId(testIds.profiles.profile);

    await expect(profile).toHaveCount(1, TIMEOUT_AVERAGE);

    for (const text of texts) {
      await expect(profile).toContainText(text, TIMEOUT_AVERAGE);
    }

    for (const text of missingTexts) {
      await expect(profile).not.toContainText(text, TIMEOUT_AVERAGE);
    }
  }

  async assertNoProfile(): Promise<void> {
    await expect(this.page.getByTestId(testIds.profiles.profile)).toHaveCount(0, TIMEOUT_AVERAGE);
  }
}
