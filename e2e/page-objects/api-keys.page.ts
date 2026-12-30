import { expect } from "@playwright/test";
import { SignUpPage } from "./sign-up.page";
import { testIds } from "../../packages/client/app/kit/tests/test-ids.constants";
import { TIMEOUT_AVERAGE } from "../_e2e.constants";

export class ApiKeysPage extends SignUpPage {
  async gotoApiKeys(): Promise<void> {
    await this.page.goto("/user/api-keys");
  }

  async startApiKey({ name }: { name: string }): Promise<void> {
    await this.click(testIds.apiKeys.add);

    await expect(this.page).toHaveURL("/user/api-keys/new");

    await this.page.getByTestId(testIds.apiKeys.name).fill(name);

    await this.click(testIds.apiKeys.create);
  }

  async confirmPassword({ password }: { password: string }): Promise<void> {
    await this.page.getByTestId(testIds.apiKeys.password).fill(password);

    await this.click(testIds.apiKeys.confirm);
  }

  async assertInvalidPassword(): Promise<void> {
    await expect(this.page.getByTestId(testIds.apiKeys.invalidPassword)).toBeVisible(
      TIMEOUT_AVERAGE,
    );
    await expect(this.page.getByTestId(testIds.apiKeys.key)).toHaveCount(0);
  }

  async assertCreated(): Promise<void> {
    await expect(this.page.getByTestId(testIds.apiKeys.key)).toHaveValue(
      /^nullish_/,
      TIMEOUT_AVERAGE,
    );
  }

  async backToApiKeys(): Promise<void> {
    await this.click(testIds.apiKeys.done);

    await expect(this.page).toHaveURL("/user/api-keys");
  }

  async deleteApiKey(): Promise<void> {
    await this.click(testIds.apiKeys.actions);
    await this.click(testIds.apiKeys.delete);
    await this.click(`${testIds.apiKeys.delete}-confirm`);
  }

  async assertApiKey({ name }: { name: string }): Promise<void> {
    const apiKey = this.page.getByTestId(testIds.apiKeys.apiKey);

    await expect(apiKey).toHaveCount(1, TIMEOUT_AVERAGE);
    await expect(apiKey).toContainText(name);
  }

  async assertNoApiKey(): Promise<void> {
    await expect(this.page.getByTestId(testIds.apiKeys.add)).toBeVisible(TIMEOUT_AVERAGE);
    await expect(this.page.getByTestId(testIds.apiKeys.apiKey)).toHaveCount(0, TIMEOUT_AVERAGE);
  }
}
