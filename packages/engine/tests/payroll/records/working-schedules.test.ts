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
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish, InvalidArrayLengthError } from "@usenullish/nullish-common";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import {
  DbCollectionWorkingSchedules,
  DbWorkingSchedules,
} from "../../../src/payroll/records/working-schedules";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const schedules = DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const seedSchedule = async (organizationId: string): Promise<string> => {
  const [row] = await db.insert(schedules).values({ organizationId, weeklyHours: 42 }).returning();
  assertNonNullish(row);
  return row.id;
};

const seedEmployment = async ({
  organizationId,
  workingScheduleId,
}: {
  organizationId: string;
  workingScheduleId: string;
}): Promise<void> => {
  const [employee] = await db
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
  assertNonNullish(employee);

  await db.insert(employments).values({
    organizationId,
    employeeId: employee.id,
    startOn: new Date("2026-01-01"),
    workingTime: WorkingTime.STEADY,
    workingScheduleId,
    activityRate: 100,
  });
};

describe("working-schedules", () => {
  let orgId: string;
  let otherOrgId: string;
  let store: DbWorkingSchedules;
  let collectionStore: DbCollectionWorkingSchedules;
  let scheduleId: string;
  let otherScheduleId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    store = DbWorkingSchedules.create({ db, userId: TEST_USER_ID });
    collectionStore = DbCollectionWorkingSchedules.create({
      db,
      userId: TEST_USER_ID,
      foreignKeyId: orgId,
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await db.execute(sql`TRUNCATE payroll.working_schedules CASCADE;`);
    scheduleId = await seedSchedule(orgId);
    otherScheduleId = await seedSchedule(otherOrgId);
  });

  describe("findById", () => {
    test("returns the schedule of the caller's organization", async () => {
      const result = await store.find({ pKey: scheduleId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(scheduleId);
      expect(result.result?.organizationId).toBe(orgId);
      expect(result.result?.weeklyHours).toBe(42);
    });

    test("resolves to undefined for a schedule of another organization", async () => {
      const result = await store.find({ pKey: otherScheduleId });

      expect(result).toEqual({ status: "success", result: undefined });
    });

    test("resolves to undefined when nothing matches", async () => {
      const result = await store.find({ pKey: TEST_MISSING_ID });

      expect(result).toEqual({ status: "success", result: undefined });
    });
  });

  describe("update", () => {
    test("changes the schedule and bumps the version", async () => {
      const result = await store.update({
        pKey: scheduleId,
        values: { version: 1, description: "Kader", weeklyHours: 45 },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.description).toBe("Kader");
      expect(result.result.weeklyHours).toBe(45);
      expect(result.result.version).toBe(2);
    });

    test("returns an error Result on a stale version", async () => {
      const result = await store.update({
        pKey: scheduleId,
        values: { version: 999, weeklyHours: 45 },
      });

      expect(result.status).toBe("error");
    });

    test("errors with InvalidArrayLengthError for a schedule of another organization", async () => {
      const result = await store.update({
        pKey: otherScheduleId,
        values: { version: 1, weeklyHours: 45 },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(InvalidArrayLengthError);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for more weekly hours than a week has", async () => {
        const result = await store.update({
          pKey: scheduleId,
          values: { version: 1, weeklyHours: 168.01 },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes a schedule and returns it", async () => {
      const result = await store.delete({ pKey: scheduleId });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result?.id).toBe(scheduleId);
      expect(await store.find({ pKey: scheduleId })).toEqual({
        status: "success",
        result: undefined,
      });
    });

    test("resolves to undefined and keeps a schedule of another organization", async () => {
      const result = await store.delete({ pKey: otherScheduleId });

      expect(result).toEqual({ status: "success", result: undefined });

      const found = await DbWorkingSchedules.create({
        db,
        userId: TEST_OTHER_USER_ID,
      }).find({ pKey: otherScheduleId });

      if (found.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(found.result?.id).toBe(otherScheduleId);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for a schedule used by an employment", async () => {
        await seedEmployment({ organizationId: orgId, workingScheduleId: scheduleId });

        const result = await store.delete({ pKey: scheduleId });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("list", () => {
    test("returns only the schedules of the parent organization", async () => {
      const result = await collectionStore.list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "createdAt", direction: "asc" },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([scheduleId]);
    });
  });

  describe("insert", () => {
    test("stamps the parent organization id and returns the schedule parsed", async () => {
      const result = await collectionStore.insert({
        values: { description: "Kader", weeklyHours: 42.5 },
      });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.organizationId).toBe(orgId);
      expect(result.result.description).toBe("Kader");
      expect(result.result.weeklyHours).toBe(42.5);
      expect(result.result.version).toBe(1);
    });

    test("leaves the description empty", async () => {
      const result = await collectionStore.insert({ values: { weeklyHours: 40 } });

      if (result.status === "error") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.description).toBeNull();
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for zero weekly hours", async () => {
        const result = await collectionStore.insert({ values: { weeklyHours: 0 } });

        expect(result.status).toBe("error");
      });

      test("returns an error when the caller is not a member of the organization", async () => {
        const outsiderStore = DbCollectionWorkingSchedules.create({
          db,
          userId: TEST_OTHER_USER_ID,
          foreignKeyId: orgId,
        });

        const result = await outsiderStore.insert({ values: { weeklyHours: 40 } });

        expect(result.status).toBe("error");
      });
    });
  });
});
