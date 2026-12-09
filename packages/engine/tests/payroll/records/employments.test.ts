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
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { DbCollectionEmployments, DbEmployments } from "../../../src/payroll/records/employments";
import { eq } from "drizzle-orm";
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
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

type InsertEmployments = Records["Payroll"]["Employments"]["Insert"];

const STEADY: InsertEmployments = {
  startOn: new Date("2026-01-01"),
  endOn: null,
  workingTime: WorkingTime.STEADY,
  weeklyHours: 42,
  activityRate: 100,
};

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

describe("payroll/records/employments", () => {
  let orgId: string;
  let otherOrgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const collection = ({
    employeeId,
    userId = TEST_USER_ID,
  }: {
    employeeId: string;
    userId?: string;
  }) => DbCollectionEmployments.create({ db, userId, foreignKeyId: employeeId });

  const store = (userId = TEST_USER_ID) => DbEmployments.create({ db, userId });

  const insert = async ({
    employeeId,
    values = STEADY,
  }: {
    employeeId: string;
    values?: InsertEmployments;
  }) => {
    const result = await collection({ employeeId }).insert({ values });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  describe("insert", () => {
    test("stamps the employee and returns the employment", async () => {
      const employeeId = await createEmployee(orgId);

      const employment = await insert({ employeeId });

      expect(employment.employeeId).toBe(employeeId);
      expect(employment.organizationId).toBe(orgId);
      expect(employment.startOn).toEqual(new Date("2026-01-01"));
      expect(employment.activityRate).toBe(100);
    });

    test("adds an irregular employment without hours nor rate", async () => {
      const employeeId = await createEmployee(orgId);

      const employment = await insert({
        employeeId,
        values: {
          startOn: new Date("2026-01-01"),
          workingTime: WorkingTime.UNSTEADY,
          weeklyHours: null,
          activityRate: null,
        },
      });

      expect(employment.workingTime).toBe(WorkingTime.UNSTEADY);
    });

    test("adds a re-entry after the previous employment ended", async () => {
      const employeeId = await createEmployee(orgId);
      await insert({ employeeId, values: { ...STEADY, endOn: new Date("2026-03-31") } });

      const reentry = await insert({
        employeeId,
        values: { ...STEADY, startOn: new Date("2026-06-01") },
      });

      expect(reentry.startOn).toEqual(new Date("2026-06-01"));
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for an employment overlapping another", async () => {
        const employeeId = await createEmployee(orgId);
        await insert({ employeeId });

        const result = await collection({ employeeId }).insert({
          values: { ...STEADY, startOn: new Date("2026-06-01") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for a steady employment without a rate", async () => {
        const employeeId = await createEmployee(orgId);

        const result = await collection({ employeeId }).insert({
          values: { ...STEADY, activityRate: null },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an end before the start", async () => {
        const employeeId = await createEmployee(orgId);

        const result = await collection({ employeeId }).insert({
          values: { ...STEADY, endOn: new Date("2025-12-31") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an employee of another organization", async () => {
        const employeeId = await createEmployee(otherOrgId);

        const result = await collection({ employeeId }).insert({ values: STEADY });

        expect(result.status).toBe("error");
        expect(
          await db.select().from(employments).where(eq(employments.employeeId, employeeId)),
        ).toEqual([]);
      });
    });
  });

  describe("list", () => {
    test("returns the employments of the employee only", async () => {
      const employeeId = await createEmployee(orgId);
      const siblingId = await createEmployee(orgId);

      const employment = await insert({ employeeId });
      await insert({ employeeId: siblingId });

      const result = await collection({ employeeId }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "desc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([employment.id]);
    });

    describe("ended employments", () => {
      let employeeId: string;
      let endedId: string;
      let activeId: string;

      beforeAll(async () => {
        employeeId = await createEmployee(orgId);

        endedId = (
          await insert({
            employeeId,
            values: {
              ...STEADY,
              startOn: new Date("2020-01-01"),
              endOn: new Date("2020-12-31"),
            },
          })
        ).id;

        activeId = (await insert({ employeeId })).id;
      });

      const list = async (filters?: { includeEnded: boolean }) => {
        const result = await collection({ employeeId }).list({
          pagination: { limit: 100, offset: 0 },
          sort: { field: "startOn", direction: "asc" },
          filters,
        });

        if (result.status === "error") {
          throw result.err;
        }

        return result.result.data.map(({ id }) => id);
      };

      test("returns only the active employment by default", async () => {
        expect(await list()).toEqual([activeId]);
      });

      test("returns only the active employment when ended are not included", async () => {
        expect(await list({ includeEnded: false })).toEqual([activeId]);
      });

      test("returns all the employments when ended are included", async () => {
        expect(await list({ includeEnded: true })).toEqual([endedId, activeId]);
      });
    });
  });

  describe("find", () => {
    test("returns the employment", async () => {
      const employment = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store().find({ pKey: employment.id });

      expect(result.status === "success" && result.result?.id).toBe(employment.id);
    });

    test("returns undefined to a user outside the organization", async () => {
      const employment = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: employment.id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("update", () => {
    test("ends the employment and bumps the version", async () => {
      const employment = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store().update({
        pKey: employment.id,
        values: { version: employment.version, endOn: new Date("2026-12-31") },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.endOn).toEqual(new Date("2026-12-31"));
      expect(result.result.version).toBe(employment.version + 1);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error on a stale version", async () => {
        const employment = await insert({ employeeId: await createEmployee(orgId) });

        const result = await store().update({
          pKey: employment.id,
          values: { version: employment.version + 1, activityRate: 80 },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error to a user outside the organization", async () => {
        const employment = await insert({ employeeId: await createEmployee(orgId) });

        const result = await store(TEST_OTHER_USER_ID).update({
          pKey: employment.id,
          values: { version: employment.version, activityRate: 80 },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the employment and returns it", async () => {
      const employment = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store().delete({ pKey: employment.id });

      expect(result.status === "success" && result.result?.id).toBe(employment.id);
      expect(await db.select().from(employments).where(eq(employments.id, employment.id))).toEqual(
        [],
      );
    });

    test("deletes nothing for a user outside the organization", async () => {
      const employment = await insert({ employeeId: await createEmployee(orgId) });

      const result = await store(TEST_OTHER_USER_ID).delete({ pKey: employment.id });

      expect(result.status === "success" && result.result).toBeUndefined();
      expect(
        await db.select().from(employments).where(eq(employments.id, employment.id)),
      ).toHaveLength(1);
    });
  });
});
