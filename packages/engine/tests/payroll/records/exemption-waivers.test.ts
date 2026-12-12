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
import {
  CivilStatus,
  DbSchema,
  ExemptionWaiverType,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import {
  DbCollectionExemptionWaivers,
  DbExemptionWaivers,
} from "../../../src/payroll/records/exemption-waivers";
import { eq } from "drizzle-orm";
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
const waivers = DbSchema.Payroll.ExemptionWaivers.ExemptionWaiversSchema;

const createEmployee = async (organizationId: string): Promise<string> => {
  const [row] = await db
    .insert(employees)
    .values({
      organizationId,
      lastName: "Muster",
      firstName: "Anne",
      legalSex: LegalSex.FEMALE,
      bornOn: new Date("1960-01-01"),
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

describe("payroll/records/exemption-waivers", () => {
  let orgId: string;
  let workingScheduleId: string;
  let employmentId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, orgId);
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

  const store = (userId = TEST_USER_ID) => DbExemptionWaivers.create({ db, userId });

  const collection = (userId = TEST_USER_ID) =>
    DbCollectionExemptionWaivers.create({ db, userId, foreignKeyId: employmentId });

  const insertWaiver = async ({
    startYear,
    endYear = null,
  }: {
    startYear: number;
    endYear?: number | null;
  }) => {
    const result = await collection().insert({
      values: { type: ExemptionWaiverType.RETIREE, startYear, endYear },
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  const waiversOf = async () =>
    await db.select().from(waivers).where(eq(waivers.employmentId, employmentId));

  describe("list", () => {
    test("returns the waivers of the employment", async () => {
      const { id } = await insertWaiver({ startYear: 2026 });

      const result = await collection().list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([id]);
    });
  });

  describe("find", () => {
    test("returns the waiver", async () => {
      const { id } = await insertWaiver({ startYear: 2026 });

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.startYear).toBe(2026);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await insertWaiver({ startYear: 2026 });

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    test("adds a waiver to the employment", async () => {
      const waiver = await insertWaiver({ startYear: 2026 });

      expect(waiver).toMatchObject({
        organizationId: orgId,
        employmentId,
        startYear: 2026,
        endYear: null,
      });
    });

    test("adds a waiver ending in a year", async () => {
      const waiver = await insertWaiver({ startYear: 2026, endYear: 2028 });

      expect(waiver).toMatchObject({ startYear: 2026, endYear: 2028 });
    });

    test("adds a waiver after a revoked one", async () => {
      await insertWaiver({ startYear: 2026, endYear: 2026 });
      await insertWaiver({ startYear: 2028 });

      expect(await waiversOf()).toHaveLength(2);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a waiver overlapping another", async () => {
        await insertWaiver({ startYear: 2026 });

        const result = await collection().insert({
          values: { type: ExemptionWaiverType.RETIREE, startYear: 2027 },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("update", () => {
    test("ends the waiver", async () => {
      const { id, version } = await insertWaiver({ startYear: 2026 });

      const result = await store().update({ pKey: id, values: { version, endYear: 2028 } });

      expect(result.status === "success" && result.result.endYear).toBe(2028);
    });

    test("bumps the version", async () => {
      const { id, version } = await insertWaiver({ startYear: 2026 });

      const result = await store().update({ pKey: id, values: { version, startYear: 2027 } });

      expect(result.status === "success" && result.result.version).toBe(version + 1);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for an end before the start", async () => {
        const { id, version } = await insertWaiver({ startYear: 2027 });

        const result = await store().update({ pKey: id, values: { version, endYear: 2026 } });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the waiver", async () => {
      const { id } = await insertWaiver({ startYear: 2026 });

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(await waiversOf()).toHaveLength(0);
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().delete({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });
});
