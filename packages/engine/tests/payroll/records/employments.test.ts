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
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { DbCollectionEmployments, DbEmployments } from "../../../src/payroll/records/employments";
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
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;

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
  let workingScheduleId: string;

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

  const store = (userId = TEST_USER_ID) => DbEmployments.create({ db, userId });

  const insert = async ({
    employeeId,
    startOn = new Date("2026-01-01"),
    endOn = null,
  }: {
    employeeId?: string;
    startOn?: Date;
    endOn?: Nullable<Date>;
  } = {}) =>
    await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: employeeId ?? (await createEmployee(orgId)),
      startOn,
      endOn,
      workingScheduleId,
      workingTime: WorkingTime.STEADY,
      activityRate: 100,
    });

  const employmentOf = async (id: string) => {
    const [row] = await db.select().from(employments).where(eq(employments.id, id));
    assertNonNullish(row);
    return row;
  };

  const positionDatesOf = async (employmentId: string) =>
    (await db.select().from(positions).where(eq(positions.employmentId, employmentId))).map(
      ({ startOn, endOn }) => ({ startOn, endOn }),
    );

  describe("list", () => {
    test("returns the employments of the employee only", async () => {
      const employeeId = await createEmployee(orgId);
      const id = await insert({ employeeId });
      await insert();

      const result = await DbCollectionEmployments.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: employeeId,
      }).list({
        pagination: { limit: 100, offset: 0 },
        sort: { field: "startOn", direction: "desc" },
      });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([id]);
    });

    describe("ended employments", () => {
      let employeeId: string;
      let endedId: string;
      let activeId: string;

      beforeAll(async () => {
        employeeId = await createEmployee(orgId);
        endedId = await insert({
          employeeId,
          startOn: new Date("2020-01-01"),
          endOn: new Date("2020-12-31"),
        });
        activeId = await insert({ employeeId });
      });

      const list = async (filters?: { includeEnded: boolean }) => {
        const result = await DbCollectionEmployments.create({
          db,
          userId: TEST_USER_ID,
          foreignKeyId: employeeId,
        }).list({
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
      const id = await insert();

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
    });

    test("returns undefined to a user outside the organization", async () => {
      const result = await store(TEST_OTHER_USER_ID).find({ pKey: await insert() });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("update", () => {
    const update = async ({
      id,
      values,
    }: {
      id: string;
      values: { startOn?: Date; endOn?: Nullable<Date> };
    }) => {
      const { version } = await employmentOf(id);

      const result = await store().update({ pKey: id, values: { version, ...values } });

      if (result.status === "error") {
        throw result.err;
      }

      return result.result;
    };

    test("ends the employment and its position, and bumps the version", async () => {
      const id = await insert();
      const { version } = await employmentOf(id);

      const updated = await update({ id, values: { endOn: new Date("2026-12-31") } });

      expect(updated.endOn).toEqual(new Date("2026-12-31"));
      expect(updated.version).toBe(version + 1);
      expect(await positionDatesOf(id)).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-12-31") },
      ]);
    });

    test("removes the end of the employment and its position", async () => {
      const id = await insert({ endOn: new Date("2026-06-30") });

      await update({ id, values: { endOn: null } });

      expect(await positionDatesOf(id)).toEqual([{ startOn: new Date("2026-01-01"), endOn: null }]);
    });

    test("moves the start with its position", async () => {
      const id = await insert();

      await update({ id, values: { startOn: new Date("2026-03-01") } });

      expect(await positionDatesOf(id)).toEqual([{ startOn: new Date("2026-03-01"), endOn: null }]);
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
        const id = await insert();
        const { version } = await employmentOf(id);

        const result = await store().update({
          pKey: id,
          values: { version: version + 1, endOn: new Date("2026-12-31") },
        });

        expect(result.status).toBe("error");
      });

      test("returns an error to a user outside the organization", async () => {
        const id = await insert();
        const { version } = await employmentOf(id);

        const result = await store(TEST_OTHER_USER_ID).update({
          pKey: id,
          values: { version, endOn: new Date("2026-12-31") },
        });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("delete", () => {
    test("deletes the employment with its positions and returns it", async () => {
      const id = await insert();

      const result = await store().delete({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
      expect(await db.select().from(employments).where(eq(employments.id, id))).toEqual([]);
      expect(await positionDatesOf(id)).toEqual([]);
    });

    test("deletes nothing for a user outside the organization", async () => {
      const id = await insert();

      const result = await store(TEST_OTHER_USER_ID).delete({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
      expect(await db.select().from(employments).where(eq(employments.id, id))).toHaveLength(1);
    });
  });
});
