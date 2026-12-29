import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { InvoicesStreamPage } from "./page-objects/invoices-stream.page";

const getInvoicesStreamPage = initTestSuite(InvoicesStreamPage);

const client = { name: "E2E Client" };
const line = { description: "Consulting", quantity: "2", unitPrice: "150" };

test("signs up and creates an organization", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.gotoSignUp();

  await invoicesStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await invoicesStreamPage.createOrganization({ name: "E2E Invoices Stream Organization" });

  await invoicesStreamPage.skipVat();

  await invoicesStreamPage.letsGo();

  await invoicesStreamPage.assertOnboardingVisible();

  invoicesStreamPage.rememberOrganization();
});

test("opens a draft invoice and the journal in other tabs", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.createClient(client);

  await invoicesStreamPage.openHome();

  await invoicesStreamPage.createInvoice({ clientName: client.name });

  invoicesStreamPage.rememberInvoice();

  await invoicesStreamPage.openInvoiceInOtherTab();

  await invoicesStreamPage.assertDraftInOtherTab();

  await invoicesStreamPage.assertNoLineInOtherTab();

  await invoicesStreamPage.openJournalInOtherTab();

  await invoicesStreamPage.assertNoPostingInOtherTab();
});

test("shows an added line in the other tab", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.addLine(line);

  await invoicesStreamPage.assertLineInOtherTab(line);
});

test("refuses to save over a change made since the form was opened", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.assertStaleInvoiceRefused({
    stale: "2027-01-31",
    current: "2027-02-28",
  });

  await invoicesStreamPage.assertDueOn({ dueOn: "2027-02-28" });
});

test("shows the invoice as open in the other tab", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.openDraft();

  await invoicesStreamPage.assertNotDraftInOtherTab();
});

test("shows the journal entry of the invoice in the other tab", async () => {
  const invoicesStreamPage = getInvoicesStreamPage();

  await invoicesStreamPage.assertPostingsInOtherTab();
});
