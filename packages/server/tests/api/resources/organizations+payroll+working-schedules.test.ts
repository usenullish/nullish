import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { WorkingSchedulesHandlers } from "../../../src/api/resources/_organizations+payroll+working-schedules";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const schedules = DbSchema.Payroll.WorkingSchedules.WorkingSchedulesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

describe("organization payroll working schedules", () => {
  const context = ResourceTest.init({ resource: WorkingSchedulesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/working-schedules`;

  const seed = async (organizationId: string): Promise<string> => {
    const [row] = await context.db
      .insert(schedules)
      .values({ organizationId, weeklyHours: 42 })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetWorkingSchedulesResponseSchema: listSchema,
    GetWorkingScheduleResponseSchema: schema,
  } = ApiSchema.WorkingSchedules;

  const item = {
    context,
    schema,
    rootPath: "/payroll/working-schedules",
    resourceKey: "workingSchedule",
    seed,
  };

  testList({ context, schema: listSchema, childPath, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "workingSchedule",
    values: async () => ({ description: "Kader", weeklyHours: 45 }),
    invalid: { weeklyHours: "many" },
  });

  testUpdate({ ...item, values: async () => ({ weeklyHours: 40 }) });

  testDelete(item);

  test("refuses to delete a working schedule used by an employment", async () => {
    const id = await seed(context.organizationId);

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

    await context.db.insert(employments).values({
      organizationId: context.organizationId,
      employeeId: employee.id,
      startOn: new Date("2026-01-01"),
      workingTime: WorkingTime.UNSTEADY,
      workingScheduleId: id,
    });

    const response = await context.request({
      path: `/payroll/working-schedules/${id}`,
      method: "DELETE",
      user: context.owner,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });
});
