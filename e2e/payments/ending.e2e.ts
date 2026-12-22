import { test } from "@playwright/test";
import { initTestSuite } from "../_test-suite";
import { SubscriptionEndingPage } from "../page-objects/subscription-ending.page";
import { PAYMENTS_SEED } from "../seed/payments.seed.constants";

const getSubscriptionEndingPage = initTestSuite(SubscriptionEndingPage);

test("signs in the seeded user", async () => {
  const subscriptionEndingPage = getSubscriptionEndingPage();

  const { email, password } = PAYMENTS_SEED.user;

  await subscriptionEndingPage.signIn({ email, password });

  await subscriptionEndingPage.assertSignedIn();
});

test("warns about a cancelled subscription that ends soon", async () => {
  const subscriptionEndingPage = getSubscriptionEndingPage();

  await subscriptionEndingPage.openOrganization(PAYMENTS_SEED.organizations.endingSoon);

  await subscriptionEndingPage.assertEndingBannerVisible();
});

test("opens the subscription details from the ending banner", async () => {
  const subscriptionEndingPage = getSubscriptionEndingPage();

  await subscriptionEndingPage.renew();
});

test("does not warn about a cancelled subscription that ends later", async () => {
  const subscriptionEndingPage = getSubscriptionEndingPage();

  await subscriptionEndingPage.gotoOrganizations();

  await subscriptionEndingPage.openOrganization(PAYMENTS_SEED.organizations.endingLater);

  await subscriptionEndingPage.openSubscription();

  await subscriptionEndingPage.assertEndingBannerHidden();
});
