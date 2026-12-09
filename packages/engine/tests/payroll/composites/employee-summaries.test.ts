import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { DbCollectionEmployeeSummaries } from "../../../src/payroll/composites/employee-summaries";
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

describe("payroll/composites/employee-summaries", () => {
  let orgId: string;
  let anneId: string;
  let peterId: string;

  const createEmployee = async ({
    organizationId,
    lastName,
  }: {
    organizationId: string;
    lastName: string;
  }): Promise<string> => {
    const [row] = await db
      .insert(employees)
      .values({
        organizationId,
        lastName,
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

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    const otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    anneId = await createEmployee({ organizationId: orgId, lastName: "Muster" });
    peterId = await createEmployee({ organizationId: orgId, lastName: "Keller" });
    await createEmployee({ organizationId: otherOrgId, lastName: "Other" });

    await db.insert(employments).values({
      organizationId: orgId,
      employeeId: anneId,
      startOn: new Date("2026-03-01"),
      workingTime: WorkingTime.UNSTEADY,
      workingScheduleId: await workingScheduleIdOf(db, orgId),
    });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = async ({
    userId = TEST_USER_ID,
    limit = 100,
    filters,
  }: {
    userId?: string;
    limit?: number;
    filters?: { search?: string };
  } = {}) => {
    const result = await DbCollectionEmployeeSummaries.create({
      db,
      userId,
      foreignKeyId: orgId,
    }).list({
      pagination: { limit, offset: 0 },
      sort: { field: "lastName", direction: "asc" },
      filters,
    });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result.data;
  };

  describe("list", () => {
    test("returns the employees of the organization with their employments", async () => {
      const data = await list();

      expect(data.map(({ employee: { id } }) => id)).toEqual([peterId, anneId]);
      expect(data.map(({ employments }) => employments.length)).toEqual([0, 1]);
    });

    test("searches the employees", async () => {
      const data = await list({ filters: { search: "must" } });

      expect(data.map(({ employee: { id } }) => id)).toEqual([anneId]);
    });

    test("paginates the employees", async () => {
      const data = await list({ limit: 1 });

      expect(data.map(({ employee: { id } }) => id)).toEqual([peterId]);
    });

    test("returns nothing for a search without match", async () => {
      expect(await list({ filters: { search: "nobody" } })).toEqual([]);
    });

    test("returns nothing to a user outside the organization", async () => {
      expect(await list({ userId: TEST_OTHER_USER_ID })).toEqual([]);
    });
  });
});
