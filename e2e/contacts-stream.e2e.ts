import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { ContactsStreamPage } from "./page-objects/contacts-stream.page";

const getContactsStreamPage = initTestSuite(ContactsStreamPage);

const client = { name: "E2E Client" };
const contact = { firstName: "Alex", lastName: "Muster" };
const editedContact = { lastName: "Beispiel" };

test("signs up and creates an organization", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.gotoSignUp();

  await contactsStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await contactsStreamPage.createOrganization({ name: "E2E Contacts Stream Organization" });

  await contactsStreamPage.skipVat();

  await contactsStreamPage.letsGo();

  await contactsStreamPage.assertOnboardingVisible();

  contactsStreamPage.rememberOrganization();
});

test("opens the contacts of a client in another tab", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.createClient(client);

  await contactsStreamPage.openContactsTab();

  await contactsStreamPage.openContactsInOtherTab();

  await contactsStreamPage.assertNoContactInOtherTab();
});

test("shows an added contact in the other tab", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.addContact(contact);

  await contactsStreamPage.assertContactInOtherTab(contact);
});

test("shows the new name of the contact in the other tab", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.editContact(editedContact);

  await contactsStreamPage.assertContactInOtherTab(editedContact);
});

test("refuses to save over a change made since the form was opened", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.assertStaleContactRefused({ stale: "Refused", current: "Kept" });

  await contactsStreamPage.assertContactInOtherTab({ lastName: "Kept" });
});

test("removes a deleted contact from the other tab", async () => {
  const contactsStreamPage = getContactsStreamPage();

  await contactsStreamPage.deleteContact();

  await contactsStreamPage.assertNoContactInOtherTab();
});
