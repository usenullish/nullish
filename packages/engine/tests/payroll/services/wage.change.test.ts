import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WageRecurrence } from "@usenullish/nullish-schema/db";
import { ChangeWageService } from "../../../src/payroll/services/wage.change";
import { and, asc, eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

const createEmployee = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      legalSex: LegalSex.FEMALE,
      bornOn: new Date("1990-01-01"),
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "3000",
      city: "Bern",
      country: "CH",
      language: "de",
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/services/wages/wage.change", () => {
  let orgId: string;
  let workingScheduleId: string;
  let monthlySalaryId: string;
  let employmentId: string;
  let wageId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, orgId);

    const [wageType] = await db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, orgId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);
    monthlySalaryId = wageType.id;
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    employmentId = await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: await createEmployee(orgId),
      startOn: new Date("2026-01-01"),
      workingScheduleId,
    });

    const [wage] = await db
      .insert(wages)
      .values({
        organizationId: orgId,
        employmentId,
        wageTypeId: monthlySalaryId,
        startOn: new Date("2026-01-01"),
        quantity: 1,
        unitPrice: 600000n,
        currency: "CHF",
        recurrence: WageRecurrence.RECURRING,
      })
      .returning();
    assertNonNullish(wage);
    wageId = wage.id;
  });

  const wagesOf = async () =>
    await db
      .select()
      .from(wages)
      .where(eq(wages.employmentId, employmentId))
      .orderBy(asc(wages.startOn));

  const change = async ({
    wageId: id = wageId,
    startOn,
    userId = TEST_USER_ID,
  }: {
    wageId?: string;
    startOn: string;
    userId?: string;
  }) =>
    await ChangeWageService.create({ db, userId, wageId: id }).change({
      values: { startOn: new Date(startOn), quantity: 1, unitPrice: 650000n, currency: "CHF" },
    });

  describe("change", () => {
    test("ends the wage the day before and adds the new one", async () => {
      const result = await change({ startOn: "2026-07-01" });

      if (result.status === "error") {
        throw result.err;
      }

      expect(
        (await wagesOf()).map(({ startOn, endOn, unitPrice }) => ({ startOn, endOn, unitPrice })),
      ).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30"), unitPrice: 600000n },
        { startOn: new Date("2026-07-01"), endOn: null, unitPrice: 650000n },
      ]);
    });

    test("returns the new wage, of the same wage type", async () => {
      const result = await change({ startOn: "2026-07-01" });

      expect(result.status === "success" && result.result.startOn).toEqual(new Date("2026-07-01"));
      expect(result.status === "success" && result.result.endOn).toBeNull();
      expect(result.status === "success" && result.result.wageTypeId).toBe(monthlySalaryId);
      expect(result.status === "success" && result.result.unitPrice).toBe(650000n);
    });

    test("changes the new wage again", async () => {
      const first = await change({ startOn: "2026-07-01" });

      if (first.status === "error") {
        throw first.err;
      }

      const second = await change({ wageId: first.result.id, startOn: "2026-10-01" });

      expect(second.status).toBe("success");
      expect(await wagesOf()).toHaveLength(3);
    });

    test("refuses a change starting on or before the wage starts", async () => {
      const result = await change({ startOn: "2026-01-01" });

      expect(result.status).toBe("error");
      expect(await wagesOf()).toHaveLength(1);
    });

    test("refuses a user outside the organization", async () => {
      const result = await change({ startOn: "2026-07-01", userId: TEST_OTHER_USER_ID });

      expect(result.status).toBe("error");
      expect(await wagesOf()).toHaveLength(1);
    });
  });
});
