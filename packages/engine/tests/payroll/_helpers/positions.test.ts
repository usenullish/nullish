import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import {
  getPosition,
  insertPosition,
  updatePosition,
} from "../../../src/payroll/_helpers/positions";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;

const createEmployee = async ({ organizationId }: { organizationId: string }): Promise<string> => {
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

describe("payroll/_helpers/positions", () => {
  let organizationId: string;
  let workingScheduleId: string;

  const createEmploymentWithPosition = async () => {
    const employmentId = await insertEmployment({
      db,
      organizationId,
      employeeId: await createEmployee({ organizationId }),
      startOn: new Date("2024-01-01"),
      workingScheduleId,
    });

    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    return { employmentId, positionId: position.id };
  };

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, organizationId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("getPosition", () => {
    test("returns the position", async () => {
      const { employmentId, positionId } = await createEmploymentWithPosition();

      const position = await db.transaction((tx) => getPosition({ tx, id: positionId }));

      expect(position.id).toBe(positionId);
      expect(position.employmentId).toBe(employmentId);
      expect(position.startOn).toEqual(new Date("2024-01-01"));
    });

    test("returns the position with a lock", async () => {
      const { positionId } = await createEmploymentWithPosition();

      const position = await db.transaction((tx) =>
        getPosition({ tx, id: positionId, lock: "no key update" }),
      );

      expect(position.id).toBe(positionId);
    });

    test("throws for a missing position", async () => {
      await expect(
        db.transaction((tx) => getPosition({ tx, id: TEST_MISSING_ID })),
      ).rejects.toThrow();
    });
  });

  describe("updatePosition", () => {
    test("updates the given values and returns the position", async () => {
      const { positionId } = await createEmploymentWithPosition();

      const position = await db.transaction((tx) =>
        updatePosition({ tx, id: positionId, values: { endOn: new Date("2024-06-30") } }),
      );

      expect(position.id).toBe(positionId);
      expect(position.endOn).toEqual(new Date("2024-06-30"));
      expect(position.startOn).toEqual(new Date("2024-01-01"));
    });

    test("throws for a missing position", async () => {
      await expect(
        db.transaction((tx) =>
          updatePosition({ tx, id: TEST_MISSING_ID, values: { endOn: new Date("2024-06-30") } }),
        ),
      ).rejects.toThrow();
    });
  });

  describe("insertPosition", () => {
    test("inserts a position in the employment and returns it", async () => {
      const { employmentId, positionId } = await createEmploymentWithPosition();

      const position = await db.transaction(async (tx) => {
        await updatePosition({ tx, id: positionId, values: { endOn: new Date("2024-06-30") } });

        return await insertPosition({
          tx,
          values: {
            organizationId,
            employmentId,
            startOn: new Date("2024-07-01"),
            endOn: null,
            workingTime: WorkingTime.UNSTEADY,
            workingScheduleId,
            activityRate: null,
          },
        });
      });

      expect(position.id).not.toBe(positionId);
      expect(position.employmentId).toBe(employmentId);
      expect(position.organizationId).toBe(organizationId);
      expect(position.startOn).toEqual(new Date("2024-07-01"));
      expect(position.endOn).toBeNull();
    });

    test("rejects a position overlapping another one", async () => {
      const { employmentId } = await createEmploymentWithPosition();

      await expect(
        db.transaction((tx) =>
          insertPosition({
            tx,
            values: {
              organizationId,
              employmentId,
              startOn: new Date("2024-07-01"),
              endOn: null,
              workingTime: WorkingTime.UNSTEADY,
              workingScheduleId,
              activityRate: null,
            },
          }),
        ),
      ).rejects.toThrow();
    });
  });
});
