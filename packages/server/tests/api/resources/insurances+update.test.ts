import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  CivilStatus,
  ContributionPayer,
  DbSchema,
  LegalSex,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { InsuranceAction } from "@usenullish/nullish-schema/services";
import { eq } from "drizzle-orm";
import { InsurancesUpdateHandlers } from "../../../src/api/resources/_insurances+update";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const rates = DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const employmentContributions =
  DbSchema.Payroll.EmploymentContributions.EmploymentContributionsSchema;

describe("insurances update", () => {
  const context = ResourceTest.init({ resource: InsurancesUpdateHandlers });

  const seed = async (): Promise<{ employmentId: string; rateId: string }> => {
    const [employee] = await context.db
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
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: employee.id,
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

    const [rate] = await context.db
      .insert(rates)
      .values({
        organizationId: context.organizationId,
        contribution: OrganizationContribution.SICKNESS_INSURANCE,
        code: "A1",
        payer: ContributionPayer.EMPLOYEE_AND_EMPLOYER,
        rate: 0.5,
        startOn: new Date("2026-01-01"),
      })
      .returning();
    assertNonNullish(rate);

    return { employmentId, rateId: rate.id };
  };

  const contributionsOf = async (employmentId: string) =>
    await context.db
      .select()
      .from(employmentContributions)
      .where(eq(employmentContributions.employmentId, employmentId));

  const update = async ({
    insurances,
    user,
  }: {
    insurances: unknown[];
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: "/payroll/insurances/update",
      method: "POST",
      user,
      body: { insurances },
    });

  test("answers 401 without a session", async () => {
    const { employmentId, rateId } = await seed();

    const response = await update({
      insurances: [
        { action: InsuranceAction.INSURE, employmentId, organizationContributionRateId: rateId },
      ],
    });

    expect(response.status).toBe(401);
  });

  test("insures the employment in the contract of the rate", async () => {
    const { employmentId, rateId } = await seed();

    const response = await update({
      user: context.owner,
      insurances: [
        { action: InsuranceAction.INSURE, employmentId, organizationContributionRateId: rateId },
      ],
    });

    expect(response.status).toBe(200);

    const { insured, removed } = ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema.parse(
      await response.json(),
    );

    expect(insured.map(({ contribution, code }) => ({ contribution, code }))).toEqual([
      { contribution: OrganizationContribution.SICKNESS_INSURANCE, code: "A1" },
    ]);
    expect(insured[0]?.createdAt).toBeInstanceOf(Date);
    expect(removed).toEqual([]);
    expect(await contributionsOf(employmentId)).toHaveLength(1);
  });

  test("removes the contribution of the employment", async () => {
    const { employmentId } = await seed();

    const [contribution] = await context.db
      .insert(employmentContributions)
      .values({
        organizationId: context.organizationId,
        employmentId,
        contribution: OrganizationContribution.FAMILY_ALLOWANCE,
        code: null,
      })
      .returning();
    assertNonNullish(contribution);

    const response = await update({
      user: context.owner,
      insurances: [{ action: InsuranceAction.REMOVE, employmentContributionId: contribution.id }],
    });

    expect(response.status).toBe(200);

    const { removed } = ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema.parse(
      await response.json(),
    );

    expect(removed.map(({ id }) => id)).toEqual([contribution.id]);
    expect(await contributionsOf(employmentId)).toEqual([]);
  });

  test("answers 422 and applies nothing for a rate the user cannot see", async () => {
    const { employmentId, rateId } = await seed();

    const response = await update({
      user: context.outsider,
      insurances: [
        { action: InsuranceAction.INSURE, employmentId, organizationContributionRateId: rateId },
      ],
    });

    expect(response.status).toBe(422);

    const { code } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await contributionsOf(employmentId)).toEqual([]);
  });

  test("answers 400 without insurances", async () => {
    const response = await update({ user: context.owner, insurances: [] });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an unknown action", async () => {
    const { employmentId, rateId } = await seed();

    const response = await update({
      user: context.owner,
      insurances: [{ action: "move", employmentId, organizationContributionRateId: rateId }],
    });

    expect(response.status).toBe(400);
  });
});
