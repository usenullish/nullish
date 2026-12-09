import { describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { EmployeeBankRelationsHandlers } from "../../../src/api/resources/_employees+bank-relations";
import { ResourceTest, testCreate, testDelete, testGet, testList, testUpdate } from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const bankRelations = DbSchema.Payroll.BankRelations.EmployeeBankRelationsSchema;

describe("employee bank accounts", () => {
  const context = ResourceTest.init({ resource: EmployeeBankRelationsHandlers });

  const childPath = (employeeId: string): string =>
    `/payroll/employees/${employeeId}/bank-relations`;

  const parent = async (): Promise<string> => {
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

  const seed = async (employeeId: string): Promise<string> => {
    const [row] = await context.db
      .insert(bankRelations)
      .values({
        organizationId: context.organizationId,
        employeeId,
        name: "Bank",
        iban: "CH9300762011623852957",
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const {
    GetEmployeeBankRelationsResponseSchema: listSchema,
    GetEmployeeBankRelationResponseSchema: schema,
  } = ApiSchema.EmployeeBankRelations;

  const item = {
    context,
    schema,
    rootPath: "/payroll/bank-relations",
    resourceKey: "bankRelation",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "bankRelation",
    parent,
    values: async () => ({ name: "PostFinance", iban: "CH5604835012345678009" }),
    invalid: { iban: "not-an-iban" },
  });

  testUpdate({ ...item, values: async () => ({ name: "Renamed" }) });

  testDelete(item);

  test("disables an account and decodes the date", async () => {
    const employeeId = await parent();

    const created = await context.request({
      path: childPath(employeeId),
      method: "POST",
      user: context.owner,
      body: { name: "Bank", iban: "CH9300762011623852957" },
    });

    expect(created.status).toBe(201);

    const { bankRelation } =
      ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationResponseSchema.parse(
        await created.json(),
      );

    const response = await context.request({
      path: `/payroll/bank-relations/${bankRelation.id}`,
      method: "PATCH",
      user: context.owner,
      body: {
        version: bankRelation.version,
        disabledAt: { __timestamp__: "2026-12-01T10:00:00.000Z" },
      },
    });

    expect(response.status).toBe(200);

    const { bankRelation: disabled } =
      ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationResponseSchema.parse(
        await response.json(),
      );

    expect(disabled.disabledAt).toEqual(new Date("2026-12-01T10:00:00.000Z"));
  });

  describe("disabled accounts", () => {
    const listIds = async ({
      employeeId,
      filters = "",
    }: {
      employeeId: string;
      filters?: string;
    }): Promise<string[]> => {
      const response = await context.request({
        path: `${childPath(employeeId)}?limit=100&offset=0&sort=createdAt&direction=asc${filters}`,
        user: context.owner,
      });

      expect(response.status).toBe(200);

      const { data } = listSchema.parse(await response.json());

      return data.map(({ id }) => id);
    };

    const seedDisabled = async (employeeId: string): Promise<string> => {
      const [row] = await context.db
        .insert(bankRelations)
        .values({
          organizationId: context.organizationId,
          employeeId,
          name: "Old bank",
          iban: "CH5604835012345678009",
          disabledAt: new Date(),
        })
        .returning();
      assertNonNullish(row);
      return row.id;
    };

    test("lists only the active account by default", async () => {
      const employeeId = await parent();
      await seedDisabled(employeeId);
      const activeId = await seed(employeeId);

      expect(await listIds({ employeeId })).toEqual([activeId]);
    });

    test("lists all the accounts when disabled are included", async () => {
      const employeeId = await parent();
      const disabledId = await seedDisabled(employeeId);
      const activeId = await seed(employeeId);

      expect(await listIds({ employeeId, filters: "&includeDisabled=true" })).toEqual([
        disabledId,
        activeId,
      ]);
    });
  });
});
