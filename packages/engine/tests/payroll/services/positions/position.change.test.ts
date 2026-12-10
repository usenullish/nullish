import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { ChangePositionService } from "../../../../src/payroll/services/positions/position.change";
import { asc, eq } from "drizzle-orm";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../../_test-utils";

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

describe("payroll/services/positions/position.change", () => {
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

  const kader = (startOn: string) => ({
    startOn: new Date(startOn),
    workingTime: WorkingTime.STEADY,
    workingScheduleId,
    activityRate: 80,
  });

  const change = async ({
    positionId,
    startOn,
    userId = TEST_USER_ID,
  }: {
    positionId: string;
    startOn: string;
    userId?: string;
  }) =>
    await ChangePositionService.create({ db, userId, positionId }).change({
      values: kader(startOn),
    });

  describe("change", () => {
    test("ends the position the day before and adds the new one", async () => {
      const { id } = await firstPosition();

      const result = await change({ positionId: id, startOn: "2026-07-01" });

      if (result.status === "error") {
        throw result.err;
      }

      expect((await positionsOf()).map(({ startOn, endOn }) => ({ startOn, endOn }))).toEqual([
        { startOn: new Date("2026-01-01"), endOn: new Date("2026-06-30") },
        { startOn: new Date("2026-07-01"), endOn: null },
      ]);
    });

    test("returns the new position", async () => {
      const { id } = await firstPosition();

      const result = await change({ positionId: id, startOn: "2026-07-01" });

      expect(result.status === "success" && result.result.startOn).toEqual(new Date("2026-07-01"));
      expect(result.status === "success" && result.result.endOn).toBeNull();
      expect(result.status === "success" && result.result.activityRate).toBe(80);
    });

    test("changes the new position again", async () => {
      const { id } = await firstPosition();

      const first = await change({ positionId: id, startOn: "2026-07-01" });

      if (first.status === "error") {
        throw first.err;
      }

      const second = await change({ positionId: first.result.id, startOn: "2026-10-01" });

      expect(second.status).toBe("success");
      expect(await positionsOf()).toHaveLength(3);
    });

    test("refuses a change starting on or before the position starts", async () => {
      const { id } = await firstPosition();

      const result = await change({ positionId: id, startOn: "2026-01-01" });

      expect(result.status).toBe("error");
      expect(await positionsOf()).toHaveLength(1);
    });

    test("refuses a user outside the organization", async () => {
      const { id } = await firstPosition();

      const result = await change({
        positionId: id,
        startOn: "2026-07-01",
        userId: TEST_OTHER_USER_ID,
      });

      expect(result.status).toBe("error");
      expect(await positionsOf()).toHaveLength(1);
    });
  });
});
