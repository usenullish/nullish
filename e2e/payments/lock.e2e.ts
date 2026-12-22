import { test } from "@playwright/test";
import { initTestSuite } from "../_test-suite";
import { SubscriptionLockPage } from "../page-objects/subscription-lock.page";
import { PAYMENTS_SEED } from "../seed/payments.seed.constants";

const getSubscriptionLockPage = initTestSuite(SubscriptionLockPage);

const { employeeId, batchId, migrationId } = PAYMENTS_SEED.expiredTrialRecords;

const PATHS_WITHOUT_RECORD_ID = [
  "/setup/vat",
  "/setup/ready",
  "/migrations/new",
  "/payroll/employees/new",
  "/payroll/payslips/new",
] as const;

const PATHS_WITH_RECORD_ID = [
  `/migrations/${migrationId}/import`,
  `/payroll/employees/${employeeId}/setup/bank`,
  `/payroll/employees/${employeeId}/setup/employment`,
  `/payroll/employees/${employeeId}/setup/wages`,
  `/payroll/employees/${employeeId}/setup/ready`,
  `/payroll/payslips/${batchId}/generate`,
  `/payroll/payslips/${batchId}/add-missing`,
  `/payroll/payslips/${batchId}/finalize`,
] as const;

test("signs in the seeded user", async () => {
  const subscriptionLockPage = getSubscriptionLockPage();

  const { email, password } = PAYMENTS_SEED.user;

  await subscriptionLockPage.signIn({ email, password });

  await subscriptionLockPage.assertSignedIn();
});

test("locks an organization whose trial has ended", async () => {
  const subscriptionLockPage = getSubscriptionLockPage();

  await subscriptionLockPage.openOrganization(PAYMENTS_SEED.organizations.expiredTrial);

  await subscriptionLockPage.assertLocked();
});

for (const path of PATHS_WITH_RECORD_ID) {
  test(`shows the error page on ${path}`, async () => {
    const subscriptionLockPage = getSubscriptionLockPage();

    await subscriptionLockPage.openPath({ path });

    await subscriptionLockPage.assertErrorVisible();
  });
}

for (const path of PATHS_WITHOUT_RECORD_ID) {
  test(`locks ${path}`, async () => {
    const subscriptionLockPage = getSubscriptionLockPage();

    await subscriptionLockPage.openPath({ path });

    await subscriptionLockPage.assertLocked();
  });
}

test("goes back to the organizations from the lock", async () => {
  const subscriptionLockPage = getSubscriptionLockPage();

  await subscriptionLockPage.backToOrganizations();
});

test("warns about a missed payment before the lock", async () => {
  const subscriptionLockPage = getSubscriptionLockPage();

  await subscriptionLockPage.openOrganization(PAYMENTS_SEED.organizations.pastDue);

  await subscriptionLockPage.assertGraceBannerVisible();
});

test("warns only about the deletion when a payment is missed too", async () => {
  const subscriptionLockPage = getSubscriptionLockPage();

  await subscriptionLockPage.gotoOrganizations();

  await subscriptionLockPage.openOrganization(PAYMENTS_SEED.organizations.deleted);

  await subscriptionLockPage.assertOnlyDeletedBannerVisible();
});
