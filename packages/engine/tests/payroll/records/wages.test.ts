import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WageRecurrence } from "@usenullish/nullish-schema/db";
import { DbCollectionWages, DbWages } from "../../../src/payroll/records/wages";
import { and, asc, eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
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

const wageTypeIdOf = async ({
  organizationId,
  code,
}: {
  organizationId: string;
  code: string;
}): Promise<string> => {
  const [row] = await db
    .select()
    .from(wageTypes)
    .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, code)));
  assertNonNullish(row);
  return row.id;
};

describe("payroll/records/wages", () => {
  let orgId: string;
  let workingScheduleId: string;
  let monthlySalaryId: string;
  let employmentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, orgId);
    monthlySalaryId = await wageTypeIdOf({ organizationId: orgId, code: "1000" });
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
  });

  const store = (userId = TEST_USER_ID) => DbWages.create({ db, userId });

  const collection = (userId = TEST_USER_ID) =>
    DbCollectionWages.create({ db, userId, foreignKeyId: employmentId });

  const salary = {
    startOn: new Date("2026-01-01"),
    quantity: 1,
    unitPrice: 600000n,
    currency: "CHF",
    recurrence: WageRecurrence.MONTHLY,
  };

  const raise = {
    ...salary,
    startOn: new Date("2026-07-01"),
    unitPrice: 650000n,
  };

  const insertWage = async (values: typeof salary) => {
    const result = await collection().insert({
      values: { ...values, wageTypeId: monthlySalaryId },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const wagesOf = async () =>
    await db
      .select()
      .from(wages)
      .where(eq(wages.employmentId, employmentId))
      .orderBy(asc(wages.startOn));

  const endWage = async ({ id, version }: { id: string; version: number }) => {
    const result = await store().update({
      pKey: id,
      values: { version, endOn: new Date("2026-06-30") },
    });

    if (result.status === "error") {
      throw result.err;
    }
  };

  describe("list", () => {
    test("returns the wages of the employment", async () => {
      const { id } = await insertWage(salary);

      const result = await collection().list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([id]);
    });

    describe("filters", () => {
      const list = async (filters?: { year: number }) => {
        const result = await collection().list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "startOn", direction: "asc" },
          filters,
        });

        if (result.status === "error") {
          throw result.err;
        }

        return result.result.data.map(({ id }) => id);
      };

      const endedAndActive = async () => {
        const ended = await insertWage(salary);

        await endWage(ended);

        const { id: activeId } = await insertWage(raise);

        return { endedId: ended.id, activeId };
      };

      test("returns the wages covering a day of the year", async () => {
        const { endedId, activeId } = await endedAndActive();

        expect(await list({ year: 2026 })).toEqual([endedId, activeId]);
      });

      test("returns a wage without end in the following years", async () => {
        const { activeId } = await endedAndActive();

        expect(await list({ year: 2027 })).toEqual([activeId]);
      });

      test("returns nothing for a year before the wages", async () => {
        await endedAndActive();

        expect(await list({ year: 2025 })).toEqual([]);
      });

      test("returns all the wages without a year", async () => {
        const { endedId, activeId } = await endedAndActive();

        expect(await list()).toEqual([endedId, activeId]);
      });

      test("returns a one-time wage in the year of its day", async () => {
        const result = await collection().insert({
          values: {
            ...salary,
            wageTypeId: await wageTypeIdOf({ organizationId: orgId, code: "1210" }),
            startOn: new Date("2025-12-20"),
            endOn: new Date("2025-12-20"),
            recurrence: WageRecurrence.ONE_TIME,
          },
        });

        if (result.status === "error") {
          throw result.err;
        }

        expect(await list({ year: 2025 })).toEqual([result.result.id]);
        expect(await list({ year: 2026 })).toEqual([]);
      });
    });
  });

  describe("find", () => {
    test("returns the wage", async () => {
      const { id } = await insertWage(salary);

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.unitPrice).toBe(600000n);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertWage(salary);

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    test("adds a wage to the employment", async () => {
      const wage = await insertWage(salary);

      expect(wage).toMatchObject({
        organizationId: orgId,
        employmentId,
        wageTypeId: monthlySalaryId,
        unitPrice: 600000n,
        currency: "CHF",
        endOn: null,
      });
    });

    test("adds a wage after the previous one of the same wage type ended", async () => {
      await endWage(await insertWage(salary));

      await insertWage(raise);

      expect(
        (await wagesOf()).map(({ startOn, endOn, unitPrice }) => ({ startOn, endOn, unitPrice })),
      ).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30"), unitPrice: 600000n },
        { startOn: new Date("2026-07-01"), endOn: null, unitPrice: 650000n },
      ]);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a wage overlapping another of the same wage type", async () => {
        await insertWage(salary);

        const result = await collection().insert({
          values: { ...raise, wageTypeId: monthlySalaryId },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("update", () => {
    test("changes the unit price", async () => {
      const { id, version } = await insertWage(salary);

      const result = await store().update({ pKey: id, values: { version, unitPrice: 620000n } });

      expect(result.status === "success" && result.result.unitPrice).toBe(620000n);
    });
  });

  describe("delete", () => {
    test("deletes the wage", async () => {
      const { id } = await insertWage(salary);

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(await wagesOf()).toHaveLength(0);
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });
});
