import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { DbSchema, SubscriptionProvider } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const plans = DbSchema.Subscription.Plans.PlansSchema;
const planRules = DbSchema.Subscription.PlanRules.PlanRulesSchema;
const subscriptions = DbSchema.Subscription.Subscriptions.SubscriptionsSchema;

const LEFT = { startOn: new Date("2020-01-01"), endOn: new Date("2020-12-31") };

describe("check_organization_max_employees", () => {
  const planIds: string[] = [];
  const planRulesIds: string[] = [];

  let organizationId: string;

  const usePlan = async ({ maxEmployees }: { maxEmployees: Nullable<number> }) => {
    const [rules] = await db.insert(planRules).values({ maxMembers: 5, maxEmployees }).returning();
    assertNonNullish(rules);
    planRulesIds.push(rules.id);

    const [plan] = await db
      .insert(plans)
      .values({ provider: SubscriptionProvider.SELF, planRulesId: rules.id })
      .returning();
    assertNonNullish(plan);
    planIds.push(plan.id);

    await db
      .update(subscriptions)
      .set({ planId: plan.id })
      .where(eq(subscriptions.organizationId, organizationId));
  };

  const createEmployedEmployee = async () => {
    const employeeId = await createEmployee(db, organizationId);
    await createEmployment(db, organizationId, employeeId);
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await db.delete(plans).where(inArray(plans.id, planIds));
    await db.delete(planRules).where(inArray(planRules.id, planRulesIds));
    await client.close();
  });

  describe("adding an employee", () => {
    test("allows any employee with a plan without rules", async () => {
      await createEmployedEmployee();

      expect(await createEmployee(db, organizationId)).toBeString();
    });

    test("rejects an employee with rules without a maximum", async () => {
      await usePlan({ maxEmployees: null });

      const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("does not include employees");
    });

    test("allows an employee below the limit", async () => {
      await usePlan({ maxEmployees: 2 });
      await createEmployedEmployee();

      expect(await createEmployee(db, organizationId)).toBeString();
    });

    test("rejects an employee once the limit is reached", async () => {
      await usePlan({ maxEmployees: 1 });
      await createEmployedEmployee();

      const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("counts an employee without an employment", async () => {
      await usePlan({ maxEmployees: 1 });
      await createEmployee(db, organizationId);

      const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("does not count an employee who has left", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, LEFT);

      expect(await createEmployee(db, organizationId)).toBeString();
    });

    test("counts an employee whose employment ends in the future", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, { endOn: new Date("2999-12-31") });

      const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("does not count the employees of another organization", async () => {
      await usePlan({ maxEmployees: 1 });
      const otherOrganizationId = await createOrganization(db);
      const employeeId = await createEmployee(db, otherOrganizationId);
      await createEmployment(db, otherOrganizationId, employeeId);

      expect(await createEmployee(db, organizationId)).toBeString();
    });
  });

  describe("employing", () => {
    test("allows the first employment of an employee at the limit", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);

      expect(await createEmployment(db, organizationId, employeeId)).toBeString();
    });

    test("allows employing again an employee who left below the limit", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, LEFT);

      expect(await createEmployment(db, organizationId, employeeId)).toBeString();
    });

    test("rejects employing again an employee who left once the limit is reached", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, LEFT);
      await createEmployedEmployee();

      const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("rejects employing again an employee who left once an employee without an employment reaches the limit", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, LEFT);
      await createEmployee(db, organizationId);

      const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("allows adding a past employment to an employee who left at the limit", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      await createEmployment(db, organizationId, employeeId, LEFT);
      await createEmployedEmployee();

      const employmentId = await createEmployment(db, organizationId, employeeId, {
        startOn: new Date("2021-01-01"),
        endOn: new Date("2021-12-31"),
      });

      expect(employmentId).toBeString();
    });

    test("rejects reopening the employment of an employee who left once the limit is reached", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      const employmentId = await createEmployment(db, organizationId, employeeId, LEFT);
      await createEmployedEmployee();

      const error = await db
        .update(employments)
        .set({ endOn: null })
        .where(eq(employments.id, employmentId))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("rejects employing again an employee whose past employment was deleted once the limit is reached", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      const employmentId = await createEmployment(db, organizationId, employeeId, LEFT);
      await createEmployedEmployee();
      await db.delete(employments).where(eq(employments.id, employmentId));

      const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("has reached its limit of 1 employees");
    });

    test("allows setting a future end above the limit", async () => {
      await usePlan({ maxEmployees: 3 });
      const employeeId = await createEmployee(db, organizationId);
      const employmentId = await createEmployment(db, organizationId, employeeId);
      await createEmployedEmployee();
      await createEmployedEmployee();
      await usePlan({ maxEmployees: 1 });

      const rows = await db
        .update(employments)
        .set({ endOn: new Date("2999-12-31") })
        .where(eq(employments.id, employmentId))
        .returning();

      expect(rows).toHaveLength(1);
    });

    test("allows ending an employment at the limit", async () => {
      await usePlan({ maxEmployees: 1 });
      const employeeId = await createEmployee(db, organizationId);
      const employmentId = await createEmployment(db, organizationId, employeeId);

      const rows = await db
        .update(employments)
        .set({ endOn: new Date("2026-01-31") })
        .where(eq(employments.id, employmentId))
        .returning();

      expect(rows).toHaveLength(1);
    });
  });
});
