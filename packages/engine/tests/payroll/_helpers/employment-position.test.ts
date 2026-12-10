import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { asc, desc } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import {
  insertEmploymentPosition,
  listEmploymentPositions,
} from "../../../src/payroll/_helpers/employment-position";
import { updatePosition, insertPosition } from "../../../src/payroll/_helpers/positions";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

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

describe("payroll/_helpers/employment-position", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let workingScheduleId: string;

  const insert = async ({
    organizationId: id = organizationId,
    startOn,
    endOn = null,
  }: {
    organizationId?: string;
    startOn: string;
    endOn?: string | null;
  }) =>
    db.transaction(async (tx) =>
      insertEmploymentPosition({
        tx,
        values: {
          employment: {
            organizationId: id,
            employeeId: await createEmployee({ organizationId: id }),
            startOn: new Date(startOn),
            endOn: endOn === null ? null : new Date(endOn),
          },
          position: {
            workingTime: WorkingTime.UNSTEADY,
            workingScheduleId:
              id === organizationId ? workingScheduleId : await workingScheduleIdOf(db, id),
            activityRate: null,
          },
        },
      }),
    );

  const list = ({
    direction = "asc",
    limit = 100,
    offset = 0,
  }: {
    direction?: "asc" | "desc";
    limit?: number;
    offset?: number;
  } = {}) =>
    db.transaction((tx) =>
      listEmploymentPositions({
        tx,
        organizationId,
        orderBy: [direction === "asc" ? asc(employments.startOn) : desc(employments.startOn)],
        pagination: { limit, offset },
      }),
    );

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    organizationId = await createOrganization(db, TEST_USER_ID);
    otherOrganizationId = await createOrganization(db, TEST_USER_ID);
    workingScheduleId = await workingScheduleIdOf(db, organizationId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("insertEmploymentPosition", () => {
    test("inserts the employment with one position on the same dates", async () => {
      const { employment, positions } = await insert({
        startOn: "2023-01-01",
        endOn: "2023-12-31",
      });

      expect(employment.organizationId).toBe(organizationId);
      expect(positions).toHaveLength(1);
      expect(positions[0]?.employmentId).toBe(employment.id);
      expect(positions[0]?.organizationId).toBe(organizationId);
      expect(positions[0]?.startOn).toEqual(new Date("2023-01-01"));
      expect(positions[0]?.endOn).toEqual(new Date("2023-12-31"));
    });

    test("inserts an open position for an open employment", async () => {
      const { positions } = await insert({ startOn: "2024-01-01" });

      expect(positions[0]?.endOn).toBeNull();
    });
  });

  describe("listEmploymentPositions", () => {
    let employmentId: string;

    beforeAll(async () => {
      const {
        employment,
        positions: [first],
      } = await insert({ startOn: "2025-01-01" });
      assertNonNullish(first);
      employmentId = employment.id;

      await db.transaction(async (tx) => {
        await updatePosition({ tx, id: first.id, values: { endOn: new Date("2025-06-30") } });
        await insertPosition({
          tx,
          values: {
            organizationId,
            employmentId,
            startOn: new Date("2025-07-01"),
            endOn: null,
            workingTime: WorkingTime.UNSTEADY,
            workingScheduleId,
            activityRate: null,
          },
        });
      });

      await insert({ organizationId: otherOrganizationId, startOn: "2025-01-01" });
    });

    test("returns the employments of the organization only", async () => {
      const result = await list();

      expect(result).toHaveLength(3);
      expect(
        result.every(({ employment }) => employment.organizationId === organizationId),
      ).toBeTrue();
    });

    test("orders by the given column of the employment", async () => {
      const ascending = await list();
      const descending = await list({ direction: "desc" });

      expect(descending.map(({ employment: { id } }) => id)).toEqual(
        ascending.map(({ employment: { id } }) => id).toReversed(),
      );
    });

    test("returns the positions of each employment, the earliest first", async () => {
      const result = await list();

      const summary = result.find(({ employment: { id } }) => id === employmentId);

      expect(summary?.positions.map(({ startOn }) => startOn)).toEqual([
        new Date("2025-01-01"),
        new Date("2025-07-01"),
      ]);
    });

    test("does not mix the positions of several employments", async () => {
      const result = await list();

      expect(
        result.every(({ employment, positions }) =>
          positions.every(({ employmentId: id }) => id === employment.id),
        ),
      ).toBeTrue();
    });

    test("applies the limit and the offset", async () => {
      const result = await list({ limit: 1, offset: 2 });

      expect(result.map(({ employment: { id } }) => id)).toEqual([employmentId]);
      expect(result[0]?.positions).toHaveLength(2);
    });

    test("returns an empty list past the last page", async () => {
      const result = await list({ offset: 1000 });

      expect(result).toEqual([]);
    });
  });
});
