import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { MigrationPage } from "./page-objects/migration.page";
import { MigrationProvider } from "../packages/schema/src/db/constants/migrations";

const getMigrationPage = initTestSuite(MigrationPage);

test("onboards a new user with an organization", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.gotoSignUp();

  await migrationPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await migrationPage.createOrganization({ name: "E2E Banana Organization" });

  await migrationPage.skipVat();

  await migrationPage.letsGo();

  await migrationPage.assertOnboardingVisible();
});

test("moves the first period to the year of the export", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.movePeriod({ startOn: "2026-01-01", endOn: "2026-12-31" });
});

test("sets the period to the year of the imported data", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.editPeriod({ startOn: "2026-01-01", endOn: "2026-12-31" });
});

test("starts a migration from Banana", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.startMigration({ provider: MigrationProvider.BANANA });
});

test("uploads the Banana export with its balances during the year", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.uploadBundle({ file: "banana.jcsv", validOn: "2026-06-30" });
});

test("runs the migration", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.runMigration();
});

test("migrates the customers as clients, not the suppliers", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.assertClients({
    names: ["Seeblick Atelier GmbH", "Lea Muster", "Bergbach Holz AG"],
    notNames: ["Druckerei Nord GmbH"],
  });
});

test("balances the balance sheet on the balances of 30 June", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.assertBalanceSheet({ totalInCents: 2_600_035 });
});

test("shows the result of the first half-year in the income statement", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.assertIncomeStatement({ resultInCents: 770_000 });
});

test("shows the postings of an account in the account ledger", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.openAccountLedger();
});

test("exports the migrated data", async () => {
  const migrationPage = getMigrationPage();

  await migrationPage.exportData({
    clientNames: ["Seeblick Atelier GmbH", "Lea Muster", "Bergbach Holz AG"],
  });
});
