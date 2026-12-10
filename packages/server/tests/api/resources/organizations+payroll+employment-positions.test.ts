import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { EmploymentPositionsHandlers } from "../../../src/api/resources/_organizations+payroll+employment-positions";
import { ResourceTest, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

describe("employment positions", () => {
  const context = ResourceTest.init({ resource: EmploymentPositionsHandlers });

  const path = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/employment-positions`;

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

  const values = async () => ({
    employment: { employeeId: await createEmployee(), startOn: { __date__: "2026-01-01" } },
    position: {
      workingTime: WorkingTime.STEADY,
      workingScheduleId: await workingScheduleId(),
      activityRate: 80,
    },
  });

  const listEmploymentIds = async (): Promise<string[]> => {
    const response = await context.request({
      path: `${path(context.organizationId)}?limit=100&offset=0&sort=createdAt&direction=asc`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = ApiSchema.EmploymentPosition.GetEmploymentPositionsResponseSchema.parse(
      await response.json(),
    );

    return data.map(({ employment: { id } }) => id);
  };

  describe("create", () => {
    test("answers 401 without a session", async () => {
      const response = await context.request({
        path: path(context.organizationId),
        method: "POST",
        body: await values(),
      });

      expect(response.status).toBe(401);
    });

    test("creates the employment with its position", async () => {
      const body = await values();

      const response = await context.request({
        path: path(context.organizationId),
        method: "POST",
        user: context.owner,
        body,
      });

      expect(response.status).toBe(201);

      const {
        employmentPosition: { employment, positions },
      } = ApiSchema.EmploymentPosition.CreateEmploymentPositionResponseSchema.parse(
        await response.json(),
      );

      expect(employment.employeeId).toBe(body.employment.employeeId);
      expect(employment.startOn).toEqual(new Date("2026-01-01"));
      expect(
        positions.map(({ startOn, endOn, activityRate }) => ({ startOn, endOn, activityRate })),
      ).toEqual([{ startOn: new Date("2026-01-01"), endOn: null, activityRate: 80 }]);
      expect(await listEmploymentIds()).toContain(employment.id);
    });

    test("answers 400 for invalid values", async () => {
      const body = await values();

      const response = await context.request({
        path: path(context.organizationId),
        method: "POST",
        user: context.owner,
        body: { ...body, position: { ...body.position, workingTime: "sometimes" } },
      });

      expect(response.status).toBe(400);
    });

    test("creates nothing for a user outside the organization", async () => {
      const before = await listEmploymentIds();

      const response = await context.request({
        path: path(context.organizationId),
        method: "POST",
        user: context.outsider,
        body: await values(),
      });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect((await listEmploymentIds()).toSorted()).toEqual(before.toSorted());
    });
  });
});
