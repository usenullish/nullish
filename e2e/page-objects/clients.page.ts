import { expect } from "@playwright/test";
import { OnboardingStepsPage } from "./onboarding-steps.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

const CLIENT_URL = /\/billing\/clients\/[0-9a-f-]{36}$/;
const CONTACTS_URL = /\/billing\/clients\/[0-9a-f-]{36}\/contacts$/;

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
}
