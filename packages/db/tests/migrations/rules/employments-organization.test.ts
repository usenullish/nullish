import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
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

describe("check_employments_organization", () => {
  let organizationId: string;
  let employeeId: string;
  let otherOrganizationId: string;
  let otherEmployeeId: string;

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

    otherOrganizationId = await createOrganization(db);
    otherEmployeeId = await createEmployee(db, otherOrganizationId);
  });

  test("accepts an employment with the organization of its employee", async () => {
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const [row] = await db.select().from(employments).where(eq(employments.id, employmentId));

    expect(row?.organizationId).toBe(organizationId);
  });

  test("rejects an employment with another organization than its employee", async () => {
    const error = await createEmployment(db, otherOrganizationId, employeeId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain(
      "organization_id must match the parent payroll.employees",
    );
  });

  test("rejects changing the organization of an employment", async () => {
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const error = await db
      .update(employments)
      .set({ organizationId: otherOrganizationId })
      .where(eq(employments.id, employmentId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "organization_id must match the parent payroll.employees",
    );
  });

  test("rejects moving an employment to an employee of another organization", async () => {
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const error = await db
      .update(employments)
      .set({ employeeId: otherEmployeeId })
      .where(eq(employments.id, employmentId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "organization_id must match the parent payroll.employees",
    );
  });
});
