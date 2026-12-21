import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  DbSchema,
  MembershipRole,
  OrganizationSubscriptionStatus,
  SubscriptionProvider,
  SubscriptionStatus,
} from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbCollectionSubscriptionSummaries } from "../../../src/subscription/composites/subscription-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;
const plans = DbSchema.Subscription.Plans.PlansSchema;
const planRules = DbSchema.Subscription.PlanRules.PlanRulesSchema;
const memberships = DbSchema.Core.Memberships.MembershipsSchema;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const listSummaries = (organizationId: string) =>
  DbCollectionSubscriptionSummaries.create({
    db,
    userId: TEST_USER_ID,
    foreignKeyId: organizationId,
  }).list({
    pagination: { limit: 100, offset: 0 },
    sort: { field: "createdAt", direction: "asc" },
  });

const organizationStatusOf = async (organizationId: string) => {
  const result = await listSummaries(organizationId);

  if (result.status === "error") {
    throw result.err;
  }

  return result.result.data[0]?.organization.status;
};

const updateSubscription = ({
  organizationId,
  values,
}: {
  organizationId: string;
  values: Partial<typeof subscriptions.$inferInsert>;
}) => db.update(subscriptions).set(values).where(eq(subscriptions.organizationId, organizationId));

describe("DbCollectionSubscriptionSummaries", () => {
  beforeEach(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("returns the subscription of the organization", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    const result = await listSummaries(organizationId);

    if (result.status === "error") {
      expect(true).toBeFalse();
      return;
    }

    expect(result.result.data).toHaveLength(1);
    expect(result.result.data[0]?.subscription.organizationId).toBe(organizationId);
  });

  test("is open with an active subscription", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.OPEN);
  });

  test("is locked with an active subscription after its end", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { periodEnd: new Date(Date.now() - DAY_MS) },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.LOCKED);
  });

  test("is open with a trialing subscription before its end", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { status: SubscriptionStatus.TRIALING, periodEnd: new Date(Date.now() + DAY_MS) },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.OPEN);
  });

  test("is locked with a trialing subscription after its end", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { status: SubscriptionStatus.TRIALING, periodEnd: new Date(Date.now() - DAY_MS) },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.LOCKED);
  });

  test("is in grace with a past due subscription within the grace days", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { status: SubscriptionStatus.PAST_DUE, periodEnd: new Date(Date.now() - DAY_MS) },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.GRACE);
  });

  test("is in grace with a past due subscription before its end", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { status: SubscriptionStatus.PAST_DUE, periodEnd: new Date(Date.now() + DAY_MS) },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.GRACE);
  });

  test("is locked with a past due subscription after the grace days", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: {
        status: SubscriptionStatus.PAST_DUE,
        periodEnd: new Date(Date.now() - 8 * DAY_MS),
      },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.LOCKED);
  });

  test("is locked with an inactive subscription", async () => {
    const organizationId = await createOrganization(db, TEST_USER_ID);

    await updateSubscription({
      organizationId,
      values: { status: SubscriptionStatus.INACTIVE },
    });

    expect(await organizationStatusOf(organizationId)).toBe(OrganizationSubscriptionStatus.LOCKED);
  });

  describe("expiresAt", () => {
    const organizationOf = async (organizationId: string) => {
      const result = await listSummaries(organizationId);

      if (result.status === "error") {
        throw result.err;
      }

      return result.result.data[0]?.organization;
    };

    test("is empty for an open organization without end", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);

      expect(await organizationOf(organizationId)).toEqual({
        status: OrganizationSubscriptionStatus.OPEN,
        expiresAt: null,
      });
    });

    test("is the end of the subscription for an open organization", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const periodEnd = new Date(Date.now() + DAY_MS);

      await updateSubscription({ organizationId, values: { periodEnd } });

      expect(await organizationOf(organizationId)).toEqual({
        status: OrganizationSubscriptionStatus.OPEN,
        expiresAt: periodEnd,
      });
    });

    test("is the end of the subscription plus the grace days in grace", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);
      const periodEnd = new Date(Date.now() - DAY_MS);

      await updateSubscription({
        organizationId,
        values: { status: SubscriptionStatus.PAST_DUE, periodEnd },
      });

      const organization = await organizationOf(organizationId);

      if (organization?.status !== OrganizationSubscriptionStatus.GRACE) {
        expect(true).toBeFalse();
        return;
      }

      const expected = periodEnd.getTime() + 7 * DAY_MS;

      expect(Math.abs(organization.expiresAt.getTime() - expected)).toBeLessThanOrEqual(HOUR_MS);
    });

    test("is absent for a locked organization", async () => {
      const organizationId = await createOrganization(db, TEST_USER_ID);

      await updateSubscription({
        organizationId,
        values: { status: SubscriptionStatus.INACTIVE },
      });

      expect(await organizationOf(organizationId)).toEqual({
        status: OrganizationSubscriptionStatus.LOCKED,
      });
    });
  });

  describe("members", () => {
    const planIds: string[] = [];
    const planRulesIds: string[] = [];

    let organizationId: string;

    const usePlan = async ({ maxMembers }: { maxMembers: number }) => {
      const [rules] = await db.insert(planRules).values({ maxMembers }).returning();
      assertNonNullish(rules);
      planRulesIds.push(rules.id);

      const [plan] = await db
        .insert(plans)
        .values({ provider: SubscriptionProvider.STRIPE, planRulesId: rules.id })
        .returning();
      assertNonNullish(plan);
      planIds.push(plan.id);

      await updateSubscription({ organizationId, values: { planId: plan.id } });
    };

    const addMember = () =>
      db
        .insert(memberships)
        .values({ organizationId, userId: TEST_OTHER_USER_ID, role: MembershipRole.ACCOUNTANT });

    const readMembers = async () => {
      const result = await listSummaries(organizationId);

      if (result.status === "error") {
        throw result.err;
      }

      return result.result.data[0]?.plan.rules?.members;
    };

    beforeEach(async () => {
      organizationId = await createOrganization(db, TEST_USER_ID);
    });

    afterAll(async () => {
      await resetDb(db);
      await db.delete(plans).where(inArray(plans.id, planIds));
      await db.delete(planRules).where(inArray(planRules.id, planRulesIds));
    });

    test("returns the remaining members below the maximum", async () => {
      await usePlan({ maxMembers: 3 });
      await addMember();

      expect(await readMembers()).toEqual({ max: 3, remaining: 1 });
    });

    test("returns none remaining at the maximum", async () => {
      await usePlan({ maxMembers: 1 });

      expect(await readMembers()).toEqual({ max: 1, remaining: 0 });
    });

    test("returns none remaining above the maximum", async () => {
      await addMember();
      await usePlan({ maxMembers: 1 });

      expect(await readMembers()).toEqual({ max: 1, remaining: 0 });
    });
  });

  test("returns nothing for an organization the user is not a member of", async () => {
    const organizationId = await createOrganization(db, TEST_OTHER_USER_ID);

    expect(await listSummaries(organizationId)).toEqual({
      status: "success",
      result: { data: [] },
    });
  });
});
