import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { ClientsPage } from "./page-objects/clients.page";

const getClientsPage = initTestSuite(ClientsPage);

const contact = { firstName: "Alex", lastName: "Muster" };
const editedLastName = "Beispiel";
const profile = { name: "E2E Profile" };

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
});

test("creates a client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.createClient({ name: "E2E Client" });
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

test("opens the billing profiles of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openProfilesTab();

  await clientsPage.assertNoProfile();
});

test("adds a billing profile", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.addProfile({ name: profile.name, paymentTermDays: "10" });

  await clientsPage.assertProfile({ texts: [profile.name, "10"] });
});

test("edits the billing profile", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.editProfile({ paymentTermDays: "45" });

  await clientsPage.assertProfile({ texts: [profile.name, "45"] });
});

test("deletes the billing profile", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.deleteProfile();

  await clientsPage.assertNoProfile();
});

test("goes back to the details of the client", async () => {
  const clientsPage = getClientsPage();

  await clientsPage.openDetailsTab();
});
