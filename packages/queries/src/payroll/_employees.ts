import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { inArray } from "drizzle-orm";

type SelectEmployee = Records["Payroll"]["Employees"]["Select"];

export const listEmployees = async ({
  tx,
  employeeIds,
}: {
  tx: Tx;
  employeeIds: SelectEmployee["id"][];
}): Promise<SelectEmployee[]> =>
  await selectMany({
    tx,
    table: DbSchema.Payroll.Employees.EmployeesSchema,
    schema: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
    where: inArray(DbSchema.Payroll.Employees.EmployeesSchema.id, employeeIds),
  });
