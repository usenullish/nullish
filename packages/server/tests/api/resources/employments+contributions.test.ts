import { describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { EmploymentContributionsHandlers } from "../../../src/api/resources/_employments+contributions";
import {
  insertEmployment,
  ResourceTest,
  testCreate,
  testList,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const contributions = DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

describe("employment contributions", () => {
  const context = ResourceTest.init({ resource: EmploymentContributionsHandlers });

  const childPath = (employmentId: string): string =>
    `/payroll/employments/${employmentId}/contributions`;

  const createEmployee = async (): Promise<string> => {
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

  const parent = async (): Promise<string> =>
    await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

  const seed = async (employmentId: string): Promise<string> => {
    const [row] = await context.db
      .insert(contributions)
      .values({
        organizationId: context.organizationId,
        employmentId,
        contribution: OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE,
        code: "A1",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetEmploymentContributionsResponseSchema: listSchema,
    CreateEmploymentContributionResponseSchema: schema,
  } = ApiSchema.EmploymentContributions;

  testList({ context, schema: listSchema, childPath, parent, seed });

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "contribution",
    parent,
    values: async () => ({
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
      code: "A1",
    }),
    invalid: { contribution: "pension" },
  });

  describe("delete", () => {
    const rootPath = "/payroll/employment-contributions";

    const exists = async (id: string): Promise<boolean> => {
      const rows = await context.db
        .select({ id: contributions.id })
        .from(contributions)
        .where(eq(contributions.id, id));
      return rows.length > 0;
    };

    test("answers 401 without a session", async () => {
      const id = await seed(await parent());

      const response = await context.request({ path: `${rootPath}/${id}`, method: "DELETE" });

      expect(response.status).toBe(401);
      expect(await exists(id)).toBe(true);
    });

    test("deletes the item", async () => {
      const id = await seed(await parent());

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(204);
      expect(await exists(id)).toBe(false);
    });

    test("answers 404 to a user outside the organization", async () => {
      const id = await seed(await parent());

      const response = await context.request({
        path: `${rootPath}/${id}`,
        method: "DELETE",
        user: context.outsider,
      });

      expect(response.status).toBe(404);
      expect(await exists(id)).toBe(true);
    });

    test("answers 400 for an invalid id", async () => {
      const response = await context.request({
        path: `${rootPath}/not-a-uuid`,
        method: "DELETE",
        user: context.owner,
      });

      expect(response.status).toBe(400);
    });
  });
});
