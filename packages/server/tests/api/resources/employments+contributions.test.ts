import { describe } from "bun:test";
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
  testDelete,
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

  testDelete({
    context,
    schema,
    rootPath: "/payroll/employment-contributions",
    resourceKey: "contribution",
    parent,
    seed,
  });
});
