import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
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

const instanceRules = DbSchema.Instance.InstanceRules.InstanceRulesSchema;

const LEFT = { startOn: new Date("2020-01-01"), endOn: new Date("2020-12-31") };

describe("check_instance_max_employees", () => {
  let organizationId: string;
  let otherOrganizationId: string;

  const createOtherEmployedEmployee = async () => {
    const employeeId = await createEmployee(db, otherOrganizationId);
    await createEmployment(db, otherOrganizationId, employeeId);
  };

  beforeEach(async () => {
    await resetDb(db);
    await seedUsers(db);
    organizationId = await createOrganization(db);
    otherOrganizationId = await createOrganization(db);
  });

  afterEach(async () => {
    await db.delete(instanceRules);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test("allows any employee without instance rules", async () => {
    expect(await createEmployee(db, organizationId)).toBeString();
  });

  test("allows any employee without a maximum", async () => {
    await db.insert(instanceRules).values({ maxEmployees: null });

    expect(await createEmployee(db, organizationId)).toBeString();
  });

  test("allows an employee below the limit", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 2 });
    await createOtherEmployedEmployee();

    expect(await createEmployee(db, organizationId)).toBeString();
  });

  test("rejects an employee once the organizations together reach the limit", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    await createOtherEmployedEmployee();

    const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });

  test("does not count an employee who has left", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, otherOrganizationId);
    await createEmployment(db, otherOrganizationId, employeeId, LEFT);

    expect(await createEmployee(db, organizationId)).toBeString();
  });

  test("counts an employee without an employment", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    await createEmployee(db, otherOrganizationId);

    const error = await createEmployee(db, organizationId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });

  test("allows the first employment of an employee at the limit", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, organizationId);

    expect(await createEmployment(db, organizationId, employeeId)).toBeString();
  });

  test("rejects employing again an employee who left once the limit is reached", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, organizationId);
    await createEmployment(db, organizationId, employeeId, LEFT);
    await createOtherEmployedEmployee();

    const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });

  test("rejects employing again an employee who left once an employee without an employment reaches the limit", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, organizationId);
    await createEmployment(db, organizationId, employeeId, LEFT);
    await createEmployee(db, otherOrganizationId);

    const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });

  test("rejects employing again an employee whose past employment was deleted once the limit is reached", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, organizationId);
    const employmentId = await createEmployment(db, organizationId, employeeId, LEFT);
    await createOtherEmployedEmployee();
    await db.delete(employments).where(eq(employments.id, employmentId));

    const error = await createEmployment(db, organizationId, employeeId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });

  test("rejects reopening the employment of an employee who left once the limit is reached", async () => {
    await db.insert(instanceRules).values({ maxEmployees: 1 });
    const employeeId = await createEmployee(db, organizationId);
    const employmentId = await createEmployment(db, organizationId, employeeId, LEFT);
    await createOtherEmployedEmployee();

    const error = await db
      .update(employments)
      .set({ endOn: null })
      .where(eq(employments.id, employmentId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("This instance has reached its limit of 1 employees");
  });
});
