import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  CheckConstraint,
  CivilStatus,
  DbSchema,
  LegalSex,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import { and, asc, eq } from "drizzle-orm";
import { WagesChangeHandlers } from "../../../src/api/resources/_wages+change";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("wage change", () => {
  const context = ResourceTest.init({ resource: WagesChangeHandlers });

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

  const seed = async (): Promise<{ employmentId: string; wageId: string }> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleId(),
    });

    const [wageType] = await context.db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    const [wage] = await context.db
      .insert(wages)
      .values({
        organizationId: context.organizationId,
        employmentId,
        wageTypeId: wageType.id,
        startOn: new Date("2026-01-01"),
        quantity: 1,
        unitPrice: 600000n,
        currency: "CHF",
        recurrence: WageRecurrence.MONTHLY,
      })
      .returning();
    assertNonNullish(wage);

    return { employmentId, wageId: wage.id };
  };

  const wagesOf = async (employmentId: string) =>
    await context.db
      .select()
      .from(wages)
      .where(eq(wages.employmentId, employmentId))
      .orderBy(asc(wages.startOn));

  const change = async ({
    wageId,
    startOn = "2026-07-01",
    user,
  }: {
    wageId: string;
    startOn?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/wages/${wageId}/change`,
      method: "POST",
      user,
      body: {
        startOn: { __date__: startOn },
        quantity: 1,
        unitPrice: { __bigint__: "650000" },
        currency: "CHF",
      },
    });

  test("answers 401 without a session", async () => {
    const { wageId } = await seed();

    const response = await change({ wageId });

    expect(response.status).toBe(401);
  });

  test("ends the wage the day before and returns the new one", async () => {
    const { employmentId, wageId } = await seed();

    const response = await change({ wageId, user: context.owner });

    expect(response.status).toBe(200);

    const { wage } = ApiSchema.WagesChange.ChangeWageResponseSchema.parse(await response.json());

    expect(wage.startOn).toEqual(new Date("2026-07-01"));
    expect(wage.endOn).toBeNull();
    expect(wage.unitPrice).toBe(650000n);
    expect((await wagesOf(employmentId)).map(({ endOn }) => endOn)).toEqual([
      new Date("2026-06-30"),
      null,
    ]);
  });

  test("answers 422 for a change starting on the wage start", async () => {
    const { employmentId, wageId } = await seed();

    const response = await change({ wageId, startOn: "2026-01-01", user: context.owner });

    expect(response.status).toBe(422);

    const { code, constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(constraint).toBe(CheckConstraint.WAGES_END_AFTER_START);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await wagesOf(employmentId)).toHaveLength(1);
  });

  test("keeps the wage for a user outside the organization", async () => {
    const { employmentId, wageId } = await seed();

    const response = await change({ wageId, user: context.outsider });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
    expect(await wagesOf(employmentId)).toHaveLength(1);
  });

  test("answers 400 for an invalid wage id", async () => {
    const response = await change({ wageId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
