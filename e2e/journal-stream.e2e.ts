import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { JournalStreamPage } from "./page-objects/journal-stream.page";

const getJournalStreamPage = initTestSuite(JournalStreamPage);

const entry = {
  reference: "E2E Entry",
  debitAccountCode: "1020",
  creditAccountCode: "3200",
  amount: "100",
};

test("signs up and creates an organization", async () => {
  const journalStreamPage = getJournalStreamPage();

  await journalStreamPage.gotoSignUp();

  await journalStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await journalStreamPage.createOrganization({ name: "E2E Journal Stream Organization" });

  await journalStreamPage.skipVat();

  await journalStreamPage.letsGo();

  await journalStreamPage.assertOnboardingVisible();

  journalStreamPage.rememberOrganization();
});

test("opens the journal in another tab", async () => {
  const journalStreamPage = getJournalStreamPage();

  await journalStreamPage.openJournalInOtherTab();

  await journalStreamPage.assertNoEntryInOtherTab();
});

test("shows a created entry in the other tab", async () => {
  const journalStreamPage = getJournalStreamPage();

  await journalStreamPage.createEntry(entry);

  await journalStreamPage.assertEntryInOtherTab(entry);
});

test("refuses to save over a change made since the form was opened", async () => {
  const journalStreamPage = getJournalStreamPage();

  await journalStreamPage.assertStaleEntryRefused({ stale: "Refused", current: "Kept" });

  await journalStreamPage.assertEntryInOtherTab({ reference: "Kept" });
});
