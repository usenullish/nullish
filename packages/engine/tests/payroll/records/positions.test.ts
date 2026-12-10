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
import { DbCollectionPositions, DbPositions } from "../../../src/payroll/records/positions";
import { asc, eq } from "drizzle-orm";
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

describe("payroll/records/positions", () => {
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
      workingTime: WorkingTime.STEADY,
      activityRate: 100,
    });
  });

  const store = (userId = TEST_USER_ID) => DbPositions.create({ db, userId });

  const collection = (userId = TEST_USER_ID) =>
    DbCollectionPositions.create({ db, userId, foreignKeyId: employmentId });

  const positionsOf = async () =>
    await db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId))
      .orderBy(asc(positions.startOn));

  const firstPosition = async () => {
    const [position] = await positionsOf();
    assertNonNullish(position);
    return position;
  };

  const endFirstPosition = async () => {
    const { id, version } = await firstPosition();

    const result = await store().update({
      pKey: id,
      values: { version, endOn: new Date("2026-06-30") },
    });

    if (result.status === "error") {
      throw result.err;
    }
  };

  const kader = {
    startOn: new Date("2026-07-01"),
    workingTime: WorkingTime.STEADY,
    activityRate: 80,
  };

  describe("list", () => {
    test("returns the positions of the employment", async () => {
      const { id } = await firstPosition();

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
      const list = async (filters?: { includeEnded: boolean }) => {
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
        const { id: endedId } = await firstPosition();

        await endFirstPosition();

        const result = await collection().insert({ values: { ...kader, workingScheduleId } });

        if (result.status === "error") {
          throw result.err;
        }

        return { endedId, activeId: result.result.id };
      };

      test("returns only the active positions by default", async () => {
        const { activeId } = await endedAndActive();

        expect(await list()).toEqual([activeId]);
      });

      test("returns only the active positions when ended are not included", async () => {
        const { activeId } = await endedAndActive();

        expect(await list({ includeEnded: false })).toEqual([activeId]);
      });

      test("returns all the positions when ended are included", async () => {
        const { endedId, activeId } = await endedAndActive();

        expect(await list({ includeEnded: true })).toEqual([endedId, activeId]);
      });
    });
  });

  describe("find", () => {
    test("returns the position", async () => {
      const { id } = await firstPosition();

      const result = await store().find({ pKey: id });

      expect(result.status === "success" && result.result?.id).toBe(id);
    });

    test("returns undefined to a user outside the organization", async () => {
      const { id } = await firstPosition();

      const result = await store(TEST_OTHER_USER_ID).find({ pKey: id });

      expect(result.status === "success" && result.result).toBeUndefined();
    });

    test("returns undefined when nothing matches", async () => {
      const result = await store().find({ pKey: TEST_MISSING_ID });

      expect(result.status === "success" && result.result).toBeUndefined();
    });
  });

  describe("insert", () => {
    test("adds a position after the previous one ended", async () => {
      await endFirstPosition();

      const result = await collection().insert({ values: { ...kader, workingScheduleId } });

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result).toMatchObject({
        organizationId: orgId,
        employmentId,
        activityRate: 80,
      });
      expect((await positionsOf()).map(({ startOn, endOn }) => ({ startOn, endOn }))).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30") },
        { startOn: new Date("2026-07-01"), endOn: null },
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

      test("returns an error for a position overlapping another", async () => {
        const result = await collection().insert({ values: { ...kader, workingScheduleId } });

        expect(result.status).toBe("error");
      });
    });
  });

  describe("update", () => {
    test("changes the activity rate", async () => {
      const { id, version } = await firstPosition();

      const result = await store().update({ pKey: id, values: { version, activityRate: 80 } });

      expect(result.status === "success" && result.result.activityRate).toBe(80);
    });
  });

  describe("delete", () => {
    test("deletes a position the employment does not need", async () => {
      await endFirstPosition();
      const inserted = await collection().insert({ values: { ...kader, workingScheduleId } });

      if (inserted.status === "error") {
        throw inserted.err;
      }

      const result = await store().delete({ pKey: inserted.result.id });

      expect(result.status === "success" && result.result?.id).toBe(inserted.result.id);
      expect(await positionsOf()).toHaveLength(1);
    });

    describe("errors", () => {
      let consoleErrorSpy: ReturnType<typeof spyOn>;

      beforeEach(() => {
        consoleErrorSpy = spyOn(console, "error").mockImplementation(() => {});
      });

      afterEach(() => {
        consoleErrorSpy.mockRestore();
      });

      test("returns an error for the only position of the employment", async () => {
        const { id } = await firstPosition();

        const result = await store().delete({ pKey: id });

        expect(result.status).toBe("error");
        expect(await positionsOf()).toHaveLength(1);
      });
    });
  });
});
