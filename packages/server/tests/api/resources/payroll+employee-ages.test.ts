import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { EmployeeAgesHandlers } from "../../../src/api/resources/_payroll+employee-ages";
import { ResourceTest } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

describe("payroll employee ages", () => {
  const context = ResourceTest.init({ resource: EmployeeAgesHandlers });

  const path = (employeeId: string): string => `/payroll/employee-ages/${employeeId}`;

  const { GetEmployeeAgeResponseSchema: schema } = ApiSchema.EmployeeAges;

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-05-15"),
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

  test("answers 401 without a session", async () => {
    const response = await context.request({ path: path(await createEmployee()) });

    expect(response.status).toBe(401);
  });

  test("returns the ages of the employee, decoded", async () => {
    const employeeId = await createEmployee();

    const response = await context.request({ path: path(employeeId), user: context.owner });

    expect(response.status).toBe(200);

    const { employeeAge } = schema.parse(await response.json());

    expect(employeeAge).toEqual({
      employeeId,
      organizationId: context.organizationId,
      contributionsStartOn: new Date("2008-01-01"),
      retiresOn: new Date("2055-05-15"),
    });
  });

  test("answers 404 to a user outside the organization", async () => {
    const response = await context.request({
      path: path(await createEmployee()),
      user: context.outsider,
    });

    expect(response.status).toBe(404);
  });

  test("answers 404 for an employee that does not exist", async () => {
    const response = await context.request({
      path: path(crypto.randomUUID()),
      user: context.owner,
    });

    expect(response.status).toBe(404);
  });

  test("answers 400 for an invalid id", async () => {
    const response = await context.request({ path: path("not-a-uuid"), user: context.owner });

    expect(response.status).toBe(400);
  });
});
