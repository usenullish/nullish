import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { InsuranceSummariesHandlers } from "../../../src/api/resources/_organizations+payroll+insurance-summaries";
import { ResourceTest, testList, workingScheduleIdOf, insertEmployment } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;
const individualContributionAmounts =
  DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

describe("organization payroll insurance summaries", () => {
  const context = ResourceTest.init({ resource: InsuranceSummariesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/insurance-summaries`;

  const { GetInsuranceSummariesResponseSchema: schema } = ApiSchema.InsuranceSummaries;

  const idOf = ({ employment }: Record<string, unknown>): unknown =>
    (employment as { id: string }).id;

  const seed = async ({
    organizationId,
    lastName = "Muster",
    startOn = new Date("2026-03-01"),
  }: {
    organizationId: string;
    lastName?: string;
    startOn?: Date;
  }): Promise<string> => {
    const [row] = await context.db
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

    return await insertEmployment({
      db: context.db,
      organizationId,
      employeeId: row.id,
      startOn,
      workingScheduleId: await workingScheduleIdOf({ db: context.db, organizationId }),
    });
  };

  const list = async (search: string) => {
    const response = await context.request({
      path: `${childPath(context.organizationId)}?limit=100&offset=0&sort=lastName&direction=asc&${search}`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    return schema.parse(await response.json()).data;
  };

  testList({
    context,
    schema,
    childPath,
    seed: (organizationId) => seed({ organizationId }),
    idOf,
  });

  test("returns the contributions and the amounts with their values decoded", async () => {
    const employmentId = await seed({
      organizationId: context.organizationId,
      lastName: "Zbinden",
    });

    await context.db.insert(employmentContributions).values({
      organizationId: context.organizationId,
      employmentId,
      contribution: OrganizationContribution.SICKNESS_INSURANCE,
      code: "A1",
    });

    await context.db.insert(individualContributionAmounts).values({
      organizationId: context.organizationId,
      employmentId,
      contribution: IndividualContribution.OCCUPATIONAL_PENSION,
      startOn: new Date("2026-03-01"),
      payer: ContributionPayer.EMPLOYEE,
      amount: 25_000n,
      periodicity: ContributionPeriodicity.MONTHLY,
      currency: "CHF",
    });

    const data = await list("search=zbin");

    expect(data.map(({ employment: { id } }) => id)).toEqual([employmentId]);
    expect(data[0]?.employment.startOn).toEqual(new Date("2026-03-01"));
    expect(
      data[0]?.contributions.map(({ contribution, code }) => ({ contribution, code })),
    ).toEqual([{ contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" }]);
    expect(data[0]?.amounts.map(({ amount, startOn }) => ({ amount, startOn }))).toEqual([
      { amount: 25_000n, startOn: new Date("2026-03-01") },
    ]);
  });

  test("filters the employments valid on a date", async () => {
    const employmentId = await seed({
      organizationId: context.organizationId,
      lastName: "Yerli",
      startOn: new Date("2099-01-01"),
    });

    expect((await list("search=yerl&validOn=2026-06-01")).map(idOf)).toEqual([]);
    expect((await list("search=yerl&validOn=2099-01-01")).map(idOf)).toEqual([employmentId]);
  });

  test("filters the employments insured and not insured in a contribution", async () => {
    const employmentId = await seed({
      organizationId: context.organizationId,
      lastName: "Xander",
    });

    await context.db.insert(employmentContributions).values({
      organizationId: context.organizationId,
      employmentId,
      contribution: OrganizationContribution.FAMILY_ALLOWANCE,
      code: null,
    });

    expect(
      (await list(`search=xand&insuredIn=${OrganizationContribution.FAMILY_ALLOWANCE}`)).map(idOf),
    ).toEqual([employmentId]);
    expect(
      (await list(`search=xand&notInsuredIn=${OrganizationContribution.FAMILY_ALLOWANCE}`)).map(
        idOf,
      ),
    ).toEqual([]);
  });

  test("answers 400 for an invalid date", async () => {
    const response = await context.request({
      path: `${childPath(context.organizationId)}?limit=100&offset=0&sort=lastName&direction=asc&validOn=not-a-date`,
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
