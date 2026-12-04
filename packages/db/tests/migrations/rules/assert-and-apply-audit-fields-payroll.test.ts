import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createEmployment,
  createOrganization,
  employees,
  employments,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("core.assert_and_apply_audit_fields on payroll", () => {
  let employee: typeof employees.$inferSelect;
  let employment: typeof employments.$inferSelect;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    const organizationId = await createOrganization(db);
    const employeeId = await createEmployee(db, organizationId);
    const employmentId = await createEmployment(db, organizationId, employeeId);

    const [employeeRow] = await db.select().from(employees).where(eq(employees.id, employeeId));
    const [employmentRow] = await db
      .select()
      .from(employments)
      .where(eq(employments.id, employmentId));
    assertNonNullish(employeeRow);
    assertNonNullish(employmentRow);

    employee = employeeRow;
    employment = employmentRow;
  });

  test("increments version and bumps updated_at on an update of an employee", async () => {
    const [updated] = await db
      .update(employees)
      .set({ city: "Thun" })
      .where(eq(employees.id, employee.id))
      .returning();

    expect(updated?.version).toBe(employee.version + 1);
    expect(updated?.updatedAt.getTime()).toBeGreaterThanOrEqual(employee.updatedAt.getTime());
  });

  test("rejects an update of an employee that sends back a stale version", async () => {
    await db.update(employees).set({ city: "Thun" }).where(eq(employees.id, employee.id));

    const error = await db
      .update(employees)
      .set({ city: "Biel", version: employee.version })
      .where(eq(employees.id, employee.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });

  test("increments version on an update of an employment", async () => {
    const [updated] = await db
      .update(employments)
      .set({ activityRate: 80 })
      .where(eq(employments.id, employment.id))
      .returning();

    expect(updated?.version).toBe(employment.version + 1);
  });

  test("rejects an update of an employment that sends back a stale version", async () => {
    await db.update(employments).set({ activityRate: 80 }).where(eq(employments.id, employment.id));

    const error = await db
      .update(employments)
      .set({ activityRate: 60, version: employment.version })
      .where(eq(employments.id, employment.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("was modified concurrently");
  });
});
