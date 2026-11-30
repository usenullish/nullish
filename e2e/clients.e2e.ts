import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { ClientsPage } from "./page-objects/clients.page";

const getClientsPage = initTestSuite(ClientsPage);

const client = { name: "E2E Client" };
const contact = { firstName: "Alex", lastName: "Muster" };
const editedLastName = "Beispiel";
const billingSettings = { paymentTermDays: "10", accountCode: "3200" };
const editedBillingSettings = { paymentTermDays: "45", accountCode: "3600" };

test("signs up and creates an organization", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await clientsPage.createOrganization({ name: "E2E Clients Organization" });

  await clientsPage.skipVat();

  await clientsPage.letsGo();

  await clientsPage.assertOnboardingVisible();

  clientsPage.rememberOrganization();
});

test("creates a client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.createClient(client);
});

test("opens the contacts of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openContactsTab();

  await clientsPage.assertNoContact();
});

test("adds a contact", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.addContact(contact);

  await clientsPage.assertContact({ name: [contact.firstName, contact.lastName] });
});

test("edits the contact", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.editContact({ lastName: editedLastName });

  await clientsPage.assertContact({ name: [contact.firstName, editedLastName] });
});

test("deletes the contact", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.deleteContact();

  await clientsPage.assertNoContact();
});

test("opens the billing settings of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openBillingSettingsTab();

  await clientsPage.assertNoBillingSettings();
});

test("creates the billing settings", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.saveBillingSettings(billingSettings);

  await clientsPage.assertBillingSettings(billingSettings);
});

test("edits the billing settings", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.saveBillingSettings(editedBillingSettings);

  await clientsPage.assertBillingSettings(editedBillingSettings);
});

test("clears the billing settings", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.clearBillingSettings();

  await clientsPage.assertNoBillingSettings();
});

test("goes back to the details of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openDetailsTab();
});

test("prefills a new invoice with the billing settings of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openBillingSettingsTab();

  await clientsPage.saveBillingSettings(billingSettings);

  await clientsPage.openHome();

  await clientsPage.startInvoice({ clientName: client.name });

  await clientsPage.assertInvoicePrefilled(billingSettings);
});
