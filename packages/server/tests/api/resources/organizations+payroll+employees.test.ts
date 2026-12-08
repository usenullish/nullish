import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { and, eq } from "drizzle-orm";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { EmployeesHandlers } from "../../../src/api/resources/_organizations+payroll+employees";
import { ResourceTest, testDelete, testGet, testList, testUpdate } from "./_test-utils";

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
        postalCode: "3000",
        city: "Bern",
        country: "CH",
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

  const item = {
    context,
    schema: ApiSchema.Employees.GetEmployeeResponseSchema,
    rootPath: "/payroll/employees",
    resourceKey: "employee",
    seed: (organizationId: string) => seed(organizationId),
  };

  testGet(item);

  testUpdate({ ...item, values: async () => ({ lastName: "Renamed" }) });

  testDelete(item);

  describe("create", () => {
    const { CreateEmployeeResponseSchema: createSchema } = ApiSchema.Employees;

    const values = (lastName: string) => ({
      lastName,
      firstName: "Lea",
      legalSex: LegalSex.FEMALE,
      bornOn: { __date__: "1992-04-12" },
      nationality: "CH",
      civilStatus: CivilStatus.SINGLE,
      postalCode: "8005",
      city: "Zürich",
      country: "CH",
    });

    const create = async ({
      body,
      user = context.owner,
    }: {
      body: Record<string, unknown>;
      user?: typeof context.owner;
    }) =>
      await context.request({
        path: childPath(context.organizationId),
        method: "POST",
        user,
        body,
      });

    const employeesNamed = (lastName: string) =>
      context.db
        .select()
        .from(employees)
        .where(
          and(
            eq(employees.organizationId, context.organizationId),
            eq(employees.lastName, lastName),
          ),
        );

    test("answers 401 without a session", async () => {
      const response = await context.request({
        path: childPath(context.organizationId),
        method: "POST",
        body: values("Weber"),
      });

      expect(response.status).toBe(401);
    });

    test("creates the employee", async () => {
      const response = await create({ body: values("Weber") });

      expect(response.status).toBe(201);

      const { employee } = createSchema.parse(await response.json());

      expect(employee.lastName).toBe("Weber");
      expect(employee.bornOn).toEqual(new Date("1992-04-12"));
      expect(employee.civilStatusOn).toBeNull();
      expect(employee.number).toBeGreaterThan(0);
    });

    test("creates a married employee with the date of the civil status", async () => {
      const response = await create({
        body: {
          ...values("Brunner"),
          civilStatus: CivilStatus.MARRIED,
          civilStatusOn: { __date__: "2020-05-16" },
        },
      });

      expect(response.status).toBe(201);

      const { employee } = createSchema.parse(await response.json());

      expect(employee.civilStatusOn).toEqual(new Date("2020-05-16"));
    });

    test("answers 400 for an invalid AHV number", async () => {
      const response = await create({
        body: { ...values("Frei"), socialInsuranceNumber: "123" },
      });

      expect(response.status).toBe(400);
      expect(await employeesNamed("Frei")).toEqual([]);
    });

    test("creates nothing for a user outside the organization", async () => {
      const response = await create({ body: values("Huber"), user: context.outsider });

      expect(response.ok).toBeFalse();
      expect(context.consoleError).toHaveBeenCalled();
      expect(await employeesNamed("Huber")).toEqual([]);
    });
  });
});
