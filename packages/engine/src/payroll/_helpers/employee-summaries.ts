import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import { selectMany, type Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { and, desc, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";

type Employee = Records["Payroll"]["Employees"]["Select"];
type EmployeeSummary = Composites["EmployeeSummaries"]["Select"];

const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const positionsTable = DbSchema.Payroll.Employments.PositionsSchema;

const listPositionsCoveringToday = async ({
  tx,
  employmentIds,
}: {
  tx: Tx;
  employmentIds: [
    EmployeeSummary["employments"][number]["id"],
    ...EmployeeSummary["employments"][number]["id"][],
  ];
}) =>
  await selectMany({
    tx,
    table: positionsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema,
    where: and(
      inArray(positionsTable.employmentId, employmentIds),
      lte(positionsTable.startOn, sql`current_date`),
      or(isNull(positionsTable.endOn), gte(positionsTable.endOn, sql`current_date`)),
    ),
  });

const listEmployeeEmployments = async ({
  tx,
  employees,
}: {
  tx: Tx;
  employees: [Employee, ...Employee[]];
}) => {
  return await selectMany({
    tx,
    table: employmentsTable,
    schema: RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
    where: inArray(
      employmentsTable.employeeId,
      employees.map(({ id }) => id),
    ),
    orderBy: [desc(employmentsTable.startOn)],
  });
};

export const loadEmployeeSummaries = async ({
  tx,
  employees,
}: {
  tx: Tx;
  employees: [Employee, ...Employee[]];
}): Promise<EmployeeSummary[]> => {
  const employments = await listEmployeeEmployments({ tx, employees });

  const employmentIds = employments.map(({ id }) => id);

  const positions = isArrayAtLeastOne(employmentIds)
    ? await listPositionsCoveringToday({ tx, employmentIds })
    : [];

  return employees.map((employee) => {
    const employeeEmployments = employments.filter(({ employeeId }) => employeeId === employee.id);

    return {
      employee,
      employments: employeeEmployments,
      position:
        positions.find(({ employmentId }) =>
          employeeEmployments.some(({ id }) => id === employmentId),
        ) ?? null,
    };
  });
};
