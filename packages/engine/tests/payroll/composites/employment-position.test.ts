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
import type { Composites } from "@usenullish/nullish-schema/composites";
import { DbCollectionEmploymentPosition } from "../../../src/payroll/composites/employment-position";
import { eq } from "drizzle-orm";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

type InsertEmploymentPosition = Composites["EmploymentPosition"]["Insert"];
type Values = {
  employment: Omit<InsertEmploymentPosition["employment"], "employeeId">;
  position: InsertEmploymentPosition["position"];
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

describe("payroll/composites/employment-position", () => {
  let orgId: string;
  let otherOrgId: string;
  let steady: Values;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    steady = {
      employment: { startOn: new Date("2026-01-01"), endOn: null },
      position: {
        workingTime: WorkingTime.STEADY,
        workingScheduleId: await workingScheduleIdOf(db, orgId),
        activityRate: 100,
      },
    };
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const withDates = (employment: Values["employment"]): Values => ({ ...steady, employment });

  const insertResult = ({
    employeeId,
    values = steady,
    organizationId = orgId,
  }: {
    employeeId: string;
    values?: Values;
    organizationId?: string;
  }) =>
    DbCollectionEmploymentPosition.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: organizationId,
    }).insert({
      values: { ...values, employment: { ...values.employment, employeeId } },
    });

  const insert = async (args: Parameters<typeof insertResult>[0]) => {
    const result = await insertResult(args);

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  describe("list", () => {
    test("returns the positions of the organization with their employment", async () => {
      const inserted = await insert({ employeeId: await createEmployee(orgId) });
      await DbCollectionEmploymentPosition.create({
        db,
        userId: TEST_OTHER_USER_ID,
        foreignKeyId: otherOrgId,
      }).insert({
        values: {
          employment: {
            startOn: new Date("2026-01-01"),
            employeeId: await createEmployee(otherOrgId),
          },
          position: {
            workingTime: WorkingTime.UNSTEADY,
            workingScheduleId: await workingScheduleIdOf(db, otherOrgId),
          },
        },
      });

      const result = await DbCollectionEmploymentPosition.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "desc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data[0]).toEqual(inserted);
      expect(
        result.result.data.every(({ employment }) => employment.organizationId === orgId),
      ).toBeTrue();
    });
  });

  describe("insert", () => {
    test("stamps the employee and returns the employment", async () => {
      const employeeId = await createEmployee(orgId);

      const { employment } = await insert({ employeeId });

      expect(employment.employeeId).toBe(employeeId);
      expect(employment.organizationId).toBe(orgId);
      expect(employment.startOn).toEqual(new Date("2026-01-01"));
    });

    test("adds the position from the start to the end of the employment", async () => {
      const {
        employment,
        positions: [position],
      } = await insert({
        employeeId: await createEmployee(orgId),
        values: withDates({ startOn: new Date("2026-01-01"), endOn: new Date("2026-12-31") }),
      });

      expect(position).toMatchObject({
        organizationId: orgId,
        employmentId: employment.id,
        startOn: new Date("2026-01-01"),
        endOn: new Date("2026-12-31"),
        workingTime: WorkingTime.STEADY,
        activityRate: 100,
      });
    });

    test("adds an irregular position without rate", async () => {
      const {
        positions: [position],
      } = await insert({
        employeeId: await createEmployee(orgId),
        values: {
          ...steady,
          position: { ...steady.position, workingTime: WorkingTime.UNSTEADY, activityRate: null },
        },
      });

      expect(position?.workingTime).toBe(WorkingTime.UNSTEADY);
    });

    test("adds a re-entry after the previous employment ended", async () => {
      const employeeId = await createEmployee(orgId);
      await insert({
        employeeId,
        values: withDates({ startOn: new Date("2026-01-01"), endOn: new Date("2026-03-31") }),
      });

      const { employment } = await insert({
        employeeId,
        values: withDates({ startOn: new Date("2026-06-01") }),
      });

      expect(employment.startOn).toEqual(new Date("2026-06-01"));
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

        const result = await insertResult({
          employeeId,
          values: withDates({ startOn: new Date("2026-06-01") }),
        });

        expect(result.status).toBe("error");
      });

      test("returns an error and inserts nothing for a steady position without a rate", async () => {
        const employeeId = await createEmployee(orgId);

        const result = await insertResult({
          employeeId,
          values: { ...steady, position: { ...steady.position, activityRate: null } },
        });

        expect(result.status).toBe("error");
        expect(
          await db.select().from(employments).where(eq(employments.employeeId, employeeId)),
        ).toEqual([]);
      });

      test("returns an error for an end before the start", async () => {
        const result = await insertResult({
          employeeId: await createEmployee(orgId),
          values: withDates({ startOn: new Date("2026-01-01"), endOn: new Date("2025-12-31") }),
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an organization of another user", async () => {
        const result = await insertResult({
          employeeId: await createEmployee(otherOrgId),
          organizationId: otherOrgId,
        });

        expect(result.status).toBe("error");
      });

      test("returns an error for an employee of another organization", async () => {
        const employeeId = await createEmployee(otherOrgId);

        const result = await insertResult({ employeeId });

        expect(result.status).toBe("error");
        expect(
          await db.select().from(employments).where(eq(employments.employeeId, employeeId)),
        ).toEqual([]);
      });
    });
  });
});
