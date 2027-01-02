import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  CheckConstraint,
  CivilStatus,
  ContributionPayer,
  ContributionPeriodicity,
  DbSchema,
  IndividualContribution,
  LegalSex,
} from "@usenullish/nullish-schema/db";
import { asc, eq } from "drizzle-orm";
import { IndividualContributionAmountsChangeHandlers } from "../../../src/api/resources/_individual-contribution-amounts+change";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const amounts = DbSchema.Payroll.IndividualContributionAmounts.IndividualContributionAmountsSchema;

describe("individual contribution amount change", () => {
  const context = ResourceTest.init({ resource: IndividualContributionAmountsChangeHandlers });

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

  const workingScheduleId = () =>
    workingScheduleIdOf({ db: context.db, organizationId: context.organizationId });

  const seed = async (): Promise<{ employmentId: string; amountId: string }> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleId(),
    });

    const [amount] = await context.db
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
    assertNonNullish(amount);

    return { employmentId, amountId: amount.id };
  };

  const amountsOf = async (employmentId: string) =>
    await context.db
      .select()
      .from(amounts)
      .where(eq(amounts.employmentId, employmentId))
      .orderBy(asc(amounts.startOn));

  const change = async ({
    amountId,
    startOn = "2026-07-01",
    user,
  }: {
    amountId: string;
    startOn?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/individual-contribution-amounts/${amountId}/change`,
      method: "POST",
      user,
      body: {
        startOn: { __date__: startOn },
        amount: { __bigint__: "30000" },
        periodicity: ContributionPeriodicity.MONTHLY,
        currency: "CHF",
      },
    });

  test("answers 401 without a session", async () => {
    const { amountId } = await seed();

    const response = await change({ amountId });

    expect(response.status).toBe(401);
  });

  test("ends the amount the day before and returns the new one", async () => {
    const { employmentId, amountId } = await seed();

    const response = await change({ amountId, user: context.owner });

    expect(response.status).toBe(200);

    const { amount } =
      ApiSchema.IndividualContributionAmountsChange.ChangeIndividualContributionAmountResponseSchema.parse(
        await response.json(),
      );

    expect(amount.startOn).toEqual(new Date("2026-07-01"));
    expect(amount.endOn).toBeNull();
    expect(amount.amount).toBe(30000n);
    expect(amount.payer).toBe(ContributionPayer.EMPLOYEE);
    expect((await amountsOf(employmentId)).map(({ endOn }) => endOn)).toEqual([
      new Date("2026-06-30"),
      null,
    ]);
  });

  test("answers 422 for a change starting on the amount start", async () => {
    const { employmentId, amountId } = await seed();

    const response = await change({ amountId, startOn: "2026-01-01", user: context.owner });

    expect(response.status).toBe(422);

    const { code, constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(constraint).toBe(CheckConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_END_AFTER_START);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await amountsOf(employmentId)).toHaveLength(1);
  });

  test("keeps the amount for a user outside the organization", async () => {
    const { employmentId, amountId } = await seed();

    const response = await change({ amountId, user: context.outsider });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
    expect(await amountsOf(employmentId)).toHaveLength(1);
  });

  test("answers 400 for an invalid amount id", async () => {
    const response = await change({ amountId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
