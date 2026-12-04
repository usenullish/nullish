import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("employments_no_overlap", () => {
  let organizationId: string;
  let employeeId: string;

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

  test("rejects an employment that overlaps an ended one of the same employee", async () => {
    await createEmployment(db, organizationId, employeeId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-06-30"),
    });

    const error = await createEmployment(db, organizationId, employeeId, {
      startOn: new Date("2026-06-01"),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("employments_no_overlap");
  });

  test("rejects an employment while another one has no end", async () => {
    await createEmployment(db, organizationId, employeeId, { startOn: new Date("2026-01-01") });

    const error = await createEmployment(db, organizationId, employeeId, {
      startOn: new Date("2027-01-01"),
    }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("employments_no_overlap");
  });

  test("accepts a re-entry the day after the previous employment ends", async () => {
    await createEmployment(db, organizationId, employeeId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-06-30"),
    });

    const employmentId = await createEmployment(db, organizationId, employeeId, {
      startOn: new Date("2026-07-01"),
    });

    expect(employmentId).toBeString();
  });

  test("accepts overlapping employments of different employees", async () => {
    const otherEmployeeId = await createEmployee(db, organizationId);
    await createEmployment(db, organizationId, employeeId, { startOn: new Date("2026-01-01") });

    const employmentId = await createEmployment(db, organizationId, otherEmployeeId, {
      startOn: new Date("2026-01-01"),
    });

    expect(employmentId).toBeString();
  });
});
