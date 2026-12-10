import { describe } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { IndividualContributionAmountsHandlers } from "../../../src/api/resources/_employments+individual-contribution-amounts";
import {
  insertEmployment,
  ResourceTest,
  testCreate,
  testDelete,
  testGet,
  testList,
  testUpdate,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const amounts = DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

describe("individual contribution amounts", () => {
  const context = ResourceTest.init({ resource: IndividualContributionAmountsHandlers });

  const childPath = (employmentId: string): string =>
    `/payroll/employments/${employmentId}/individual-contribution-amounts`;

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
      .insert(amounts)
      .values({
        organizationId: context.organizationId,
        employmentId,
        contribution: IndividualContribution.OCCUPATIONAL_PENSION,
        code: "BVG1",
        payer: ContributionPayer.EMPLOYEE,
        startOn: new Date("2026-01-01"),
        amount: 25000n,
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetIndividualContributionAmountsResponseSchema: listSchema,
    GetIndividualContributionAmountResponseSchema: schema,
  } = ApiSchema.IndividualContributionAmounts;

  const item = {
    context,
    schema,
    rootPath: "/payroll/individual-contribution-amounts",
    resourceKey: "amount",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "amount",
    parent,
    values: async () => ({
      contribution: IndividualContribution.OCCUPATIONAL_PENSION,
      code: "BVG1",
      payer: ContributionPayer.EMPLOYEE,
      startOn: { __date__: "2026-01-01" },
      amount: { __bigint__: "25000" },
      periodicity: ContributionPeriodicity.MONTHLY,
      currency: "CHF",
    }),
    invalid: { periodicity: "weekly" },
  });

  testUpdate({ ...item, values: async () => ({ amount: { __bigint__: "27000" } }) });

  testDelete(item);
});
