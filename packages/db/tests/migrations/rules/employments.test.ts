import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { WorkingTime } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createOrganization,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("employments", () => {
  let organizationId: string;
  let employeeId: string;

  const insertEmployment = (values: Partial<typeof employments.$inferInsert>) =>
    db
      .insert(employments)
      .values({
        organizationId,
        employeeId,
        startOn: new Date("2026-01-01"),
        workingTime: WorkingTime.STEADY,
        weeklyHours: 42,
        activityRate: 100,
        ...values,
      })
      .returning();

  const errorOf = (values: Partial<typeof employments.$inferInsert>) =>
    insertEmployment(values).catch((e: unknown) => e);

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    employeeId = await createEmployee(db, organizationId);
  });

  describe("employments_end_after_start", () => {
    test("accepts an employment ending on the day it starts", async () => {
      const [row] = await insertEmployment({ endOn: new Date("2026-01-01") });

      expect(row?.endOn).toEqual(new Date("2026-01-01"));
    });

    test("rejects an employment ending before it starts", async () => {
      expect(causeMessage(await errorOf({ endOn: new Date("2025-12-31") }))).toContain(
        "employments_end_after_start",
      );
    });
  });

  describe("working time", () => {
    test("accepts an unsteady employment without hours and rate", async () => {
      const [row] = await insertEmployment({
        workingTime: WorkingTime.UNSTEADY,
        weeklyHours: null,
        activityRate: null,
      });

      expect(row?.workingTime).toBe(WorkingTime.UNSTEADY);
    });

    test("rejects a steady employment without weekly hours", async () => {
      expect(causeMessage(await errorOf({ weeklyHours: null }))).toContain(
        "employments_weekly_hours_if_steady",
      );
    });

    test("rejects a steady employment without activity rate", async () => {
      expect(causeMessage(await errorOf({ activityRate: null }))).toContain(
        "employments_activity_rate_if_steady",
      );
    });

    test("rejects an unsteady employment with weekly hours", async () => {
      expect(
        causeMessage(await errorOf({ workingTime: WorkingTime.UNSTEADY, activityRate: null })),
      ).toContain("employments_weekly_hours_if_steady");
    });

    test("rejects an unsteady employment with an activity rate", async () => {
      expect(
        causeMessage(await errorOf({ workingTime: WorkingTime.UNSTEADY, weeklyHours: null })),
      ).toContain("employments_activity_rate_if_steady");
    });

    test("rejects zero weekly hours", async () => {
      expect(causeMessage(await errorOf({ weeklyHours: 0 }))).toContain(
        "employments_weekly_hours_positive",
      );
    });

    test("accepts the 168 hours of a week", async () => {
      const [row] = await insertEmployment({ weeklyHours: 168 });

      expect(row?.weeklyHours).toBe(168);
    });

    test("rejects more weekly hours than a week has", async () => {
      expect(causeMessage(await errorOf({ weeklyHours: 168.01 }))).toContain(
        "employments_weekly_hours_max",
      );
    });

    test("rejects a zero activity rate", async () => {
      expect(causeMessage(await errorOf({ activityRate: 0 }))).toContain(
        "employments_activity_rate_positive",
      );
    });
  });
});
