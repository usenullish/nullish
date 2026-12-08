import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { EmployeesHandlers } from "../../../src/api/resources/_organizations+payroll+employees";
import { ResourceTest, testList } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;

describe("organization payroll employees", () => {
  const context = ResourceTest.init({ resource: EmployeesHandlers });

  const childPath = (organizationId: string): string =>
    `/organizations/${organizationId}/payroll/employees`;

  const { GetEmployeesResponseSchema: schema } = ApiSchema.Employees;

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
        civilStatusOn: new Date("1990-01-01"),
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        subdivision: "CH-BE",
        language: "de",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  testList({ context, schema, childPath, seed: (organizationId) => seed(organizationId) });

  test("decodes the dates of the employee", async () => {
    const id = await seed(context.organizationId);

    const response = await context.request({
      path: `${childPath(context.organizationId)}?limit=100&offset=0&sort=lastName&direction=asc`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());
    const employee = data.find((row) => row.id === id);

    expect(employee?.bornOn).toBeInstanceOf(Date);
    expect(employee?.createdAt).toBeInstanceOf(Date);
  });

  test("searches the last name", async () => {
    const id = await seed(context.organizationId, "Zbinden");

    const response = await context.request({
      path: `${childPath(context.organizationId)}?limit=100&offset=0&sort=lastName&direction=asc&search=zbin`,
      user: context.owner,
    });

    expect(response.status).toBe(200);

    const { data } = schema.parse(await response.json());

    expect(data.map((row) => row.id)).toEqual([id]);
  });
});
