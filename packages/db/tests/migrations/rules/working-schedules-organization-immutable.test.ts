import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createOrganization,
  createWorkingSchedule,
  resetDb,
  seedUsers,
  workingSchedules,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_organization_immutable on payroll.working_schedules", () => {
  let organizationId: string;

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

  test("rejects changing organization_id once set", async () => {
    const workingScheduleId = await createWorkingSchedule(db, organizationId);
    const otherOrganizationId = await createOrganization(db);

    const error = await db
      .update(workingSchedules)
      .set({ organizationId: otherOrganizationId })
      .where(eq(workingSchedules.id, workingScheduleId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id cannot be changed once set");
  });

  test("allows changing unrelated fields", async () => {
    const workingScheduleId = await createWorkingSchedule(db, organizationId);

    const [updated] = await db
      .update(workingSchedules)
      .set({ weeklyHours: 40 })
      .where(eq(workingSchedules.id, workingScheduleId))
      .returning();

    expect(updated?.weeklyHours).toBe(40);
  });
});
