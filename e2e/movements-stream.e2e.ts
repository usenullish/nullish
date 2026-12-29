import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { MovementsStreamPage } from "./page-objects/movements-stream.page";

const getMovementsStreamPage = initTestSuite(MovementsStreamPage);

const bankRelation = {
  name: "E2E Bank",
  iban: "CH3908704016075473007",
  accountCode: "1020",
};
const movement = { bankReference: "20261031000456" };

test("signs up and creates an organization", async () => {
  const movementsStreamPage = getMovementsStreamPage();

  await movementsStreamPage.gotoSignUp();

  await movementsStreamPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await movementsStreamPage.createOrganization({ name: "E2E Movements Stream Organization" });

  await movementsStreamPage.skipVat();

  await movementsStreamPage.letsGo();

  await movementsStreamPage.assertOnboardingVisible();

  movementsStreamPage.rememberOrganization();
});

test("opens the movements to reconcile in another tab", async () => {
  const movementsStreamPage = getMovementsStreamPage();

  await movementsStreamPage.createBankRelation(bankRelation);

  await movementsStreamPage.openReconcileInOtherTab();

  await movementsStreamPage.assertNoMovementInOtherTab();
});

test("shows an imported movement in the other tab", async () => {
  const movementsStreamPage = getMovementsStreamPage();

  await movementsStreamPage.uploadStatement({ file: "statement.camt053.xml" });

  await movementsStreamPage.importStatement();

  await movementsStreamPage.assertMovementInOtherTab(movement);
});

test("removes an ignored movement from the other tab", async () => {
  const movementsStreamPage = getMovementsStreamPage();

  await movementsStreamPage.ignoreLastMovement(movement);

  await movementsStreamPage.assertNoMovementInOtherTab();
});
