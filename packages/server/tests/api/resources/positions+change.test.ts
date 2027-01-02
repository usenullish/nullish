import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import {
  CheckConstraint,
  CivilStatus,
  DbSchema,
  LegalSex,
  WorkingTime,
} from "@usenullish/nullish-schema/db";
import { asc, eq } from "drizzle-orm";
import { PositionsChangeHandlers } from "../../../src/api/resources/_positions+change";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;

describe("position change", () => {
  const context = ResourceTest.init({ resource: PositionsChangeHandlers });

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

  const seed = async (): Promise<{ employmentId: string; positionId: string }> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleId(),
    });

    const [position] = await positionsOf(employmentId);
    assertNonNullish(position);

    return { employmentId, positionId: position.id };
  };

  const positionsOf = async (employmentId: string) =>
    await context.db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId))
      .orderBy(asc(positions.startOn));

  const change = async ({
    positionId,
    startOn = "2026-07-01",
    user,
  }: {
    positionId: string;
    startOn?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/positions/${positionId}/change`,
      method: "POST",
      user,
      body: {
        startOn: { __date__: startOn },
        workingTime: WorkingTime.STEADY,
        workingScheduleId: await workingScheduleId(),
        activityRate: 80,
      },
    });

  test("answers 401 without a session", async () => {
    const { positionId } = await seed();

    const response = await change({ positionId });

    expect(response.status).toBe(401);
  });

  test("ends the position the day before and returns the new one", async () => {
    const { employmentId, positionId } = await seed();

    const response = await change({ positionId, user: context.owner });

    expect(response.status).toBe(200);

    const { position } = ApiSchema.PositionsChange.ChangePositionResponseSchema.parse(
      await response.json(),
    );

    expect(position.startOn).toEqual(new Date("2026-07-01"));
    expect(position.endOn).toBeNull();
    expect((await positionsOf(employmentId)).map(({ endOn }) => endOn)).toEqual([
      new Date("2026-06-30"),
      null,
    ]);
  });

  test("answers 422 for a change starting on the position start", async () => {
    const { employmentId, positionId } = await seed();

    const response = await change({ positionId, startOn: "2026-01-01", user: context.owner });

    expect(response.status).toBe(422);

    const { code, constraint } = CommonSchema.Error.ErrorSchema.parse(await response.json());

    expect(code).toBe(ErrorCode.REJECTED);
    expect(constraint).toBe(CheckConstraint.POSITIONS_END_AFTER_START);
    expect(context.consoleError).toHaveBeenCalled();
    expect(await positionsOf(employmentId)).toHaveLength(1);
  });

  test("keeps the position for a user outside the organization", async () => {
    const { employmentId, positionId } = await seed();

    const response = await change({ positionId, user: context.outsider });

    expect(response.ok).toBeFalse();
    expect(context.consoleError).toHaveBeenCalled();
    expect(await positionsOf(employmentId)).toHaveLength(1);
  });

  test("answers 400 for an invalid position id", async () => {
    const response = await change({ positionId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
