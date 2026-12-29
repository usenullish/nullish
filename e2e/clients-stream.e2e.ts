import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { ClientsStreamPage } from "./page-objects/clients-stream.page";

const getClientsStreamPage = initTestSuite(ClientsStreamPage);

const client = { name: "E2E Client" };
const renamedClient = { name: "E2E Renamed" };

test("signs up and creates an organization", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.gotoSignUp();

  await clientsStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await clientsStreamPage.createOrganization({ name: "E2E Clients Stream Organization" });

  await clientsStreamPage.skipVat();

  await clientsStreamPage.letsGo();

  await clientsStreamPage.assertOnboardingVisible();

  clientsStreamPage.rememberOrganization();
});

test("opens the clients in another tab", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.openClientsInOtherTab();

  await clientsStreamPage.assertNoClientInOtherTab();
});

test("shows a created client in the other tab", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.createClient(client);

  await clientsStreamPage.assertClientInOtherTab(client);
});

test("shows the new name of the client in the other tab", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.renameClient(renamedClient);

  await clientsStreamPage.assertClientInOtherTab(renamedClient);
});

test("refuses to save over a change made since the form was opened", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.assertStaleClientRefused({ stale: "Refused", current: "Kept" });

  await clientsStreamPage.assertClientInOtherTab({ name: "Kept" });
});

test("removes a deleted client from the other tab", async () => {
  const clientsStreamPage = getClientsStreamPage();

  await clientsStreamPage.deleteClient();

  await clientsStreamPage.assertNoClientInOtherTab();
});
