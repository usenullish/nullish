import { afterAll, beforeAll, beforeEach, expect, describe, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createOrganization,
  resetDb,
  seedUsers,
  workingSchedules,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("working_schedules", () => {
  let organizationId: string;

  const insertWorkingSchedule = (weeklyHours: number) =>
    db.insert(workingSchedules).values({ organizationId, weeklyHours }).returning();

  const errorOf = (weeklyHours: number) =>
    insertWorkingSchedule(weeklyHours).catch((e: unknown) => e);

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
  });

  test("accepts the weekly hours of a company", async () => {
    const [row] = await insertWorkingSchedule(42.5);

    expect(row?.weeklyHours).toBe(42.5);
  });

  test("rejects zero weekly hours", async () => {
    expect(causeMessage(await errorOf(0))).toContain("working_schedules_weekly_hours_positive");
  });

  test("accepts the 168 hours of a week", async () => {
    const [row] = await insertWorkingSchedule(168);

    expect(row?.weeklyHours).toBe(168);
  });

  test("rejects more weekly hours than a week has", async () => {
    expect(causeMessage(await errorOf(168.01))).toContain("working_schedules_weekly_hours_max");
  });
});
