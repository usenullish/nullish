import { describe, expect, test } from "bun:test";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { EmploymentsHandlers } from "../../../src/api/resources/_employees+employments";
import {
  insertEmployment,
  ResourceTest,
  testDelete,
  testGet,
  testList,
  testUpdate,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

describe("employments", () => {
  const context = ResourceTest.init({ resource: EmploymentsHandlers });

  const childPath = (employeeId: string): string => `/payroll/employees/${employeeId}/employments`;

  const parent = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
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

  const seedWith = async ({
    employeeId,
    startOn,
    endOn = null,
  }: {
    employeeId: string;
    startOn: Date;
    endOn?: Nullable<Date>;
  }): Promise<string> =>
    await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId,
      startOn,
      endOn,
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

  const seed = (employeeId: string): Promise<string> =>
    seedWith({ employeeId, startOn: new Date("2025-01-01") });

  const { GetEmploymentsResponseSchema: listSchema, GetEmploymentResponseSchema: schema } =
    ApiSchema.Employments;

  const item = {
    context,
    schema,
    rootPath: "/payroll/employments",
    resourceKey: "employment",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testUpdate({ ...item, values: async () => ({ endOn: { __date__: "2025-03-31" } }) });

  test("answers 404 on create, employments are created with their position", async () => {
    const response = await context.request({
      path: childPath(await parent()),
      method: "POST",
      user: context.owner,
      body: { startOn: { __date__: "2026-01-01" } },
    });

    expect(response.status).toBe(404);
  });

  testDelete(item);

  test("returns the dates decoded", async () => {
    const employeeId = await parent();
    const id = await seed(employeeId);

    const response = await context.request({
      path: `/payroll/employments/${id}`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { employment } = schema.parse(await response.json());

    expect(employment?.startOn).toEqual(new Date("2025-01-01"));
  });

  describe("ended employments", () => {
    const listIds = async ({
      employeeId,
      filters = "",
    }: {
      employeeId: string;
      filters?: string;
    }): Promise<string[]> => {
      const response = await context.request({
        path: `${childPath(employeeId)}?limit=100&offset=0&sort=startOn&direction=asc${filters}`,
        user: context.owner,
      });

      expect(response.status).toBe(200);

      const { data } = listSchema.parse(await response.json());

      return data.map(({ id }) => id);
    };

    const seedEnded = (employeeId: string): Promise<string> =>
      seedWith({ employeeId, startOn: new Date("2020-01-01"), endOn: new Date("2020-12-31") });

    test("lists only the active employment by default", async () => {
      const employeeId = await parent();
      await seedEnded(employeeId);
      const activeId = await seed(employeeId);

      expect(await listIds({ employeeId })).toEqual([activeId]);
    });

    test("lists all the employments when ended are included", async () => {
      const employeeId = await parent();
      const endedId = await seedEnded(employeeId);
      const activeId = await seed(employeeId);

      expect(await listIds({ employeeId, filters: "&includeEnded=true" })).toEqual([
        endedId,
        activeId,
      ]);
    });
  });
});
