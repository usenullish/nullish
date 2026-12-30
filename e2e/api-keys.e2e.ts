import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { ApiKeysPage } from "./page-objects/api-keys.page";

const getApiKeysPage = initTestSuite(ApiKeysPage);

const password = "e2e-password";
const apiKey = { name: "E2E API Key" };

test("signs up a new user", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.gotoSignUp();

  await apiKeysPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password,
  });

  await apiKeysPage.assertNewOrganizationVisible();
});

test("opens the API keys", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.gotoApiKeys();

  await apiKeysPage.assertNoApiKey();
});

test("refuses to create an API key with a wrong password", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.startApiKey(apiKey);

  await apiKeysPage.confirmPassword({ password: "e2e-wrong-password" });

  await apiKeysPage.assertInvalidPassword();
});

test("creates the API key with the password", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.confirmPassword({ password });

  await apiKeysPage.assertCreated();
});

test("lists the API key", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.backToApiKeys();

  await apiKeysPage.assertApiKey(apiKey);
});

test("deletes the API key", async () => {
  const apiKeysPage = getApiKeysPage();

  await apiKeysPage.deleteApiKey();

  await apiKeysPage.assertNoApiKey();
});
