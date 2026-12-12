import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { DbEmployeeAges } from "../../../src/payroll/records/employee-ages";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

describe("payroll/records/employee-ages", () => {
  let employeeId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const organizationId = await createOrganization(db, TEST_USER_ID);

    const [employee] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1962-03-10"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);
    employeeId = employee.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("find", () => {
    test("returns the ages of the employee", async () => {
      const result = await DbEmployeeAges.create({ db, userId: TEST_USER_ID }).find({
        pKey: employeeId,
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result).toEqual(
        expect.objectContaining({
          employeeId,
          contributionsStartOn: new Date("1980-01-01"),
          retiresOn: new Date("2026-09-10"),
        }),
      );
    });

    test("returns nothing for an unknown employee", async () => {
      const result = await DbEmployeeAges.create({ db, userId: TEST_USER_ID }).find({
        pKey: TEST_MISSING_ID,
      });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("returns nothing to a user outside the organization", async () => {
      const result = await DbEmployeeAges.create({ db, userId: TEST_OTHER_USER_ID }).find({
        pKey: employeeId,
      });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });
});
