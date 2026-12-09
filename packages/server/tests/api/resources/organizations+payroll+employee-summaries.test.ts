import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, WorkingTime } from "@usenullish/nullish-schema/db";
import { EmployeeSummariesHandlers } from "../../../src/api/resources/_organizations+payroll+employee-summaries";
import { ResourceTest, testList, workingScheduleIdOf } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const employments = DbSchema.Payroll.Employments.EmploymentsSchema;

describe("organization payroll employee summaries", () => {
  const context = ResourceTest.init({ resource: EmployeeSummariesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/employee-summaries`;

  const { GetEmployeeSummariesResponseSchema: schema } = ApiSchema.EmployeeSummaries;

  const idOf = ({ employee }: Record<string, unknown>): unknown => (employee as { id: string }).id;

  const seed = async (organizationId: string, lastName = "Muster"): Promise<string> => {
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
    return row.id;
  };

  testList({ context, schema, childPath, seed: (organizationId) => seed(organizationId), idOf });

  test("returns the employments of the employee with their dates decoded", async () => {
    const employeeId = await seed(context.organizationId, "Zbinden");

    await context.db.insert(employments).values({
      organizationId: context.organizationId,
      employeeId,
      startOn: new Date("2026-03-01"),
      workingTime: WorkingTime.UNSTEADY,
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

    const response = await context.request({
      path: `${childPath(context.organizationId)}?limit=100&offset=0&sort=lastName&direction=asc&search=zbin`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map(({ employee: { id } }) => id)).toEqual([employeeId]);
    expect(data[0]?.employee.bornOn).toBeInstanceOf(Date);
    expect(data[0]?.employments.map(({ startOn }) => startOn)).toEqual([new Date("2026-03-01")]);
  });
});
