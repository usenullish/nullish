import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { WorkingTime } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  createWorkingSchedule,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_employments_working_schedule", () => {
  let organizationId: string;
  let employeeId: string;
  let otherWorkingScheduleId: string;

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

    otherWorkingScheduleId = await createWorkingSchedule(db, await createOrganization(db));
  });

  test("accepts a working schedule of the organization of the employment", async () => {
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const [row] = await db.select().from(employments).where(eq(employments.id, employmentId));

    expect(row?.organizationId).toBe(organizationId);
  });

  test("rejects a working schedule of another organization", async () => {
    const error = await db
      .insert(employments)
      .values({
        organizationId,
        employeeId,
        startOn: new Date("2026-01-01"),
        workingTime: WorkingTime.STEADY,
        workingScheduleId: otherWorkingScheduleId,
        activityRate: 100,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "working_schedule_id must belong to the organization of employment",
    );
  });

  test("rejects switching to a working schedule of another organization", async () => {
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const error = await db
      .update(employments)
      .set({ workingScheduleId: otherWorkingScheduleId })
      .where(eq(employments.id, employmentId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "working_schedule_id must belong to the organization of employment",
    );
  });
});
