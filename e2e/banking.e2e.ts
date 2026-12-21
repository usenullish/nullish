import { test } from "@playwright/test";
import { initTestSuite } from "./_test-suite";
import { BankingPage } from "./page-objects/banking.page";

const getBankingPage = initTestSuite(BankingPage);

test("signs up and creates an organization", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.gotoSignUp();

  await bankingPage.signUp({
    name: "E2E User",
    email: `e2e-${crypto.randomUUID()}@example.com`,
    password: "e2e-password",
  });

  await bankingPage.createOrganization({ name: "E2E Banking Organization" });

  await bankingPage.skipVat();

  await bankingPage.letsGo();

  await bankingPage.assertOnboardingVisible();
});

test("adds a bank account", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.createBankRelation({
    name: "E2E Bank",
    iban: "CH3908704016075473007",
    accountCode: "1020",
  });
});

test("uploads a camt.053 statement", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.uploadStatement({ file: "statement.camt053.xml" });
});

test("previews the statement", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.assertStatementPreview({
    movements: "1 new since",
    received: "0.00",
    paid: "15.00",
    balance: "985.00",
  });
});

test("imports the statement", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.importStatement();
});

test("shows the imported movement to reconcile", async () => {
  const bankingPage = getBankingPage();

  await bankingPage.assertMovementToReconcile({ bankReference: "20261031000456" });
});
