import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbSchema, SubscriptionProvider, SubscriptionStatus } from "@usenullish/nullish-schema/db";
import { SubscriptionTrialsService } from "../../src/subscription/services/subscription-trials";
import { createOrganization, openTestDb, resetDb, seedUsers, TEST_USER_ID } from "../_test-utils";

const plans = DbSchema.Subscription.Plans.PlansSchema;
const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;
const organizations = DbSchema.Core.Organizations.OrganizationsSchema;

const DAY_MS = 24 * 60 * 60 * 1000;

const instance = await openTestDb();
const db = instance.connection;

const service = SubscriptionTrialsService.create({ db });

const startTrial = async ({
  organizationId,
  days,
}: {
  organizationId: string;
  days: number;
}): Promise<Date> => {
  const periodEnd = new Date(Date.now() + days * DAY_MS);

  await db
    .update(subscriptions)
    .set({ status: SubscriptionStatus.TRIALING, periodEnd })
    .where(eq(subscriptions.organizationId, organizationId));

  return periodEnd;
};

const subscriptionOf = async ({ organizationId }: { organizationId: string }) => {
  const [subscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.organizationId, organizationId));
  assertNonNullish(subscription);

  return subscription;
};

describe("SubscriptionTrialsService", () => {
  let stripePlanId: string;

  beforeAll(async () => {
    const [plan] = await db
      .insert(plans)
      .values({ provider: SubscriptionProvider.STRIPE })
      .returning();
    assertNonNullish(plan);
    stripePlanId = plan.id;
  });

  beforeEach(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await db.delete(plans).where(eq(plans.id, stripePlanId));
    await instance.close();
  });

  describe("list", () => {
    test("lists the trialing organizations with their name and end, the soonest end first", async () => {
      const laterId = await createOrganization(db, TEST_USER_ID);
      const laterEnd = await startTrial({ organizationId: laterId, days: 20 });

      const soonerId = await createOrganization(db, TEST_USER_ID);
      const soonerEnd = await startTrial({ organizationId: soonerId, days: 5 });

      const { id: laterSubscriptionId } = await subscriptionOf({ organizationId: laterId });
      const { id: soonerSubscriptionId } = await subscriptionOf({ organizationId: soonerId });

      const result = await service.list();

      expect(result).toEqual({
        status: "success",
        result: [
          {
            subscriptionId: soonerSubscriptionId,
            organizationId: soonerId,
            name: `Org ${TEST_USER_ID}`,
            periodEnd: soonerEnd,
          },
          {
            subscriptionId: laterSubscriptionId,
            organizationId: laterId,
            name: `Org ${TEST_USER_ID}`,
            periodEnd: laterEnd,
          },
        ],
      });
    });

    test("leaves out the organizations that are not trialing", async () => {
      await createOrganization(db, TEST_USER_ID);

      const result = await service.list();

      expect(result).toEqual({ status: "success", result: [] });
    });

    test("leaves out the organizations marked as deleted", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      await startTrial({ organizationId, days: 5 });

      await db
        .update(organizations)
        .set({ deletedAt: new Date() })
        .where(eq(organizations.id, organizationId));

      const result = await service.list();

      expect(result).toEqual({ status: "success", result: [] });
    });

    test("leaves out the trials of a payment provider", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      await startTrial({ organizationId, days: 5 });

      await db
        .update(subscriptions)
        .set({ planId: stripePlanId })
        .where(eq(subscriptions.organizationId, organizationId));

      const result = await service.list();

      expect(result).toEqual({ status: "success", result: [] });
    });
  });

  describe("extendTrialEnd", () => {
    test("moves the end of a trial to a later date", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      await startTrial({ organizationId, days: 5 });
      const { id: subscriptionId } = await subscriptionOf({ organizationId });

      const periodEnd = new Date(Date.now() + 40 * DAY_MS);

      const result = await service.extendTrialEnd({ subscriptionId, periodEnd });

      expect(result.status).toBe("success");
      expect(result.status === "success" ? result.result?.periodEnd : undefined).toEqual(periodEnd);
      expect((await subscriptionOf({ organizationId })).periodEnd).toEqual(periodEnd);
    });

    test("moves the end of a trial on a plan that has expired since", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      await startTrial({ organizationId, days: 5 });

      const [plan] = await db
        .insert(plans)
        .values({
          provider: SubscriptionProvider.SELF,
          trialDays: 14,
          expiresAt: new Date(Date.now() + DAY_MS),
        })
        .returning();
      assertNonNullish(plan);

      await db
        .update(subscriptions)
        .set({ planId: plan.id })
        .where(eq(subscriptions.organizationId, organizationId));

      await db.update(plans).set({ expiresAt: new Date() }).where(eq(plans.id, plan.id));

      const { id: subscriptionId } = await subscriptionOf({ organizationId });
      const periodEnd = new Date(Date.now() + 40 * DAY_MS);

      const result = await service.extendTrialEnd({ subscriptionId, periodEnd });

      expect(result.status).toBe("success");
      expect((await subscriptionOf({ organizationId })).periodEnd).toEqual(periodEnd);

      await resetDb(db);
      await db.delete(plans).where(eq(plans.id, plan.id));
    });

    test("keeps the end of a trial when the date is earlier", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const currentEnd = await startTrial({ organizationId, days: 5 });
      const { id: subscriptionId } = await subscriptionOf({ organizationId });

      const result = await service.extendTrialEnd({
        subscriptionId,
        periodEnd: new Date(Date.now() + 2 * DAY_MS),
      });

      expect(result).toEqual({ status: "success", result: undefined });
      expect((await subscriptionOf({ organizationId })).periodEnd).toEqual(currentEnd);
    });

    test("changes nothing for an organization that is not trialing", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const { id: subscriptionId } = await subscriptionOf({ organizationId });

      const result = await service.extendTrialEnd({
        subscriptionId,
        periodEnd: new Date(Date.now() + 40 * DAY_MS),
      });

      expect(result).toEqual({ status: "success", result: undefined });
      expect((await subscriptionOf({ organizationId })).periodEnd).toBeNull();
    });

    test("changes nothing for the trial of a payment provider", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const currentEnd = await startTrial({ organizationId, days: 5 });

      await db
        .update(subscriptions)
        .set({ planId: stripePlanId })
        .where(eq(subscriptions.organizationId, organizationId));

      const { id: subscriptionId } = await subscriptionOf({ organizationId });

      const result = await service.extendTrialEnd({
        subscriptionId,
        periodEnd: new Date(Date.now() + 40 * DAY_MS),
      });

      expect(result).toEqual({ status: "success", result: undefined });
      expect((await subscriptionOf({ organizationId })).periodEnd).toEqual(currentEnd);
    });
  });
});
