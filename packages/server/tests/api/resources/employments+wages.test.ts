import { describe } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { CivilStatus, DbSchema, LegalSex, WageRecurrence } from "@usenullish/nullish-schema/db";
import { and, eq } from "drizzle-orm";
import { WagesHandlers } from "../../../src/api/resources/_employments+wages";
import {
  insertEmployment,
  ResourceTest,
  testCreate,
  testDelete,
  testGet,
  testList,
  testUpdate,
  workingScheduleIdOf,
} from "./_test-utils";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;

describe("wages", () => {
  const context = ResourceTest.init({ resource: WagesHandlers });

  const childPath = (employmentId: string): string => `/payroll/employments/${employmentId}/wages`;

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

  const monthlySalaryId = async (): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(row);
    return row.id;
  };

  const parent = async (): Promise<string> =>
    await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

  const seed = async (employmentId: string): Promise<string> => {
    const [row] = await context.db
      .insert(wages)
      .values({
        organizationId: context.organizationId,
        employmentId,
        wageTypeId: await monthlySalaryId(),
        startOn: new Date("2026-01-01"),
        quantity: 1,
        unitPrice: 600000n,
        currency: "CHF",
        recurrence: WageRecurrence.RECURRING,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const { GetWagesResponseSchema: listSchema, GetWageResponseSchema: schema } = ApiSchema.Wages;

  const item = {
    context,
    schema,
    rootPath: "/payroll/wages",
    resourceKey: "wage",
    parent,
    seed,
  };

  testList({ context, schema: listSchema, childPath, parent, seed });

  testGet(item);

  testCreate({
    context,
    schemas: { list: listSchema, item: schema },
    childPath,
    resourceKey: "wage",
    parent,
    values: async () => ({
      wageTypeId: await monthlySalaryId(),
      startOn: { __date__: "2026-01-01" },
      quantity: 1,
      unitPrice: { __bigint__: "600000" },
      currency: "CHF",
      recurrence: WageRecurrence.RECURRING,
    }),
    invalid: { quantity: "many" },
  });

  testUpdate({ ...item, values: async () => ({ unitPrice: { __bigint__: "620000" } }) });

  testDelete(item);
});
