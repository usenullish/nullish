import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { DbCollectionEmployeeSummaries } from "../../../src/payroll/composites/employee-summaries";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
  insertEmployment,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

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

    await insertEmployment({
      db,
      organizationId: orgId,
      employeeId: anneId,
      startOn: new Date("2026-03-01"),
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

    describe("count", () => {
      const listWithCount = ({
        pagination,
        filters,
      }: {
        pagination: { limit: number; offset: number };
        filters?: { search?: string };
      }) =>
        DbCollectionEmployeeSummaries.create({
          db,
          userId: TEST_USER_ID,
          foreignKeyId: orgId,
        }).list({
          pagination,
          sort: { field: "lastName", direction: "asc" },
          filters,
          count: { mode: "exact" },
        });

      test("returns the total of the employees beyond the page", async () => {
        const result = await listWithCount({ pagination: { limit: 1, offset: 0 } });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.data).toHaveLength(1);
        expect(result.result.pagination).toEqual({ total: 2 });
      });

      test("counts only the employees matching the search", async () => {
        const result = await listWithCount({
          pagination: { limit: 100, offset: 0 },
          filters: { search: "must" },
        });

        if (result.status === "error") {
          throw result.err;
        }

        expect(result.result.pagination).toEqual({ total: 1 });
      });

      test("returns the total of a page without employees", async () => {
        const result = await listWithCount({ pagination: { limit: 100, offset: 100 } });

        expect(result).toEqual({
          status: "success",
          result: { data: [], pagination: { total: 2 } },
        });
      });
    });
  });
});
