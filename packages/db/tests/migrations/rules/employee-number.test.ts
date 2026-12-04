import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createEmployee,
  createOrganization,
  employeeValues,
  employees,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const numberOf = async (employeeId: string): Promise<number | undefined> => {
  const [row] = await db
    .select({ number: employees.number })
    .from(employees)
    .where(eq(employees.id, employeeId));

  return row?.number;
};

describe("assign_employee_number", () => {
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

  test("assigns 1 to the first employee of an organization", async () => {
    const employeeId = await createEmployee(db, organizationId);

    expect(await numberOf(employeeId)).toBe(1);
  });

  test("assigns the next number in the order employees are inserted", async () => {
    await createEmployee(db, organizationId);

    const employeeId = await createEmployee(db, organizationId);

    expect(await numberOf(employeeId)).toBe(2);
  });

  test("numbers each organization separately", async () => {
    const otherOrganizationId = await createOrganization(db);
    await createEmployee(db, organizationId);

    const employeeId = await createEmployee(db, otherOrganizationId);

    expect(await numberOf(employeeId)).toBe(1);
  });

  test("ignores a number provided at insert", async () => {
    const [row] = await db
      .insert(employees)
      .values({ ...employeeValues(organizationId), number: 42 })
      .returning();

    expect(row?.number).toBe(1);
  });

  test("does not reuse the number of a deleted employee that is not the last", async () => {
    const deletedId = await createEmployee(db, organizationId);
    await createEmployee(db, organizationId);
    await db.delete(employees).where(eq(employees.id, deletedId));

    const employeeId = await createEmployee(db, organizationId);

    expect(await numberOf(employeeId)).toBe(3);
  });

  test("keeps the number when the employee is updated", async () => {
    const employeeId = await createEmployee(db, organizationId);

    const [updated] = await db
      .update(employees)
      .set({ city: "Thun" })
      .where(eq(employees.id, employeeId))
      .returning();

    expect(updated?.number).toBe(1);
  });

  test("rejects changing the number", async () => {
    const employeeId = await createEmployee(db, organizationId);

    const error = await db
      .update(employees)
      .set({ number: 7 })
      .where(eq(employees.id, employeeId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("number cannot be changed");
  });
});
