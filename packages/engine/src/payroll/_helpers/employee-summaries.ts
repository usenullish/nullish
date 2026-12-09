import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { desc, inArray } from "drizzle-orm";

type Employee = Records["Payroll"]["Employees"]["Select"];
type EmployeeSummary = Composites["EmployeeSummaries"]["Select"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;

export const loadEmployeeSummaries = async ({
  tx,
  employees,
}: {
  tx: Tx;
  employees: [Employee, ...Employee[]];
}): Promise<EmployeeSummary[]> => {
  const employments = await selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: inArray(
      employmentsTable.employeeId,
      employees.map(({ id }) => id),
    ),
    orderBy: [desc(employmentsTable.startOn)],
  });

  return employees.map((employee) => ({
    employee,
    employments: employments.filter(({ employeeId }) => employeeId === employee.id),
  }));
};
