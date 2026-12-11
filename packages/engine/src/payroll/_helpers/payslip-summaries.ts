import type { SelectManyFilterArgs, Tx } from "@usenullish/nullish-db";
import { DbSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { eq, getTableColumns } from "drizzle-orm";

type Payslip = Records["Payroll"]["Payslips"]["Select"];
type PayslipSummary = Composites["PayslipSummaries"]["Select"];

const payslipsTable = DbSchema.Payroll.Payslips.PayslipsSchema;
const employmentsTable = DbSchema.Payroll.Employments.EmploymentsSchema;
const employeesTable = DbSchema.Payroll.Employees.EmployeesSchema;
const aggregatesTable = DbSchema.Payroll.PayslipAggregates.PayslipAggregatesSchema;

export const listPayslipSummaries = async ({
  tx,
  batchId,
  pagination,
  orderBy,
}: {
  tx: Tx;
  batchId: Payslip["batchId"];
} & Required<SelectManyFilterArgs>): Promise<PayslipSummary[]> => {
  const rows = await tx
    .select({
      payslip: getTableColumns(payslipsTable),
      employee: getTableColumns(employeesTable),
      aggregates: {
        grossAmount: aggregatesTable.grossAmount,
        toPayAmount: aggregatesTable.toPayAmount,
      },
    })
    .from(payslipsTable)
    .innerJoin(aggregatesTable, eq(aggregatesTable.payslipId, payslipsTable.id))
    .innerJoin(employmentsTable, eq(employmentsTable.id, payslipsTable.employmentId))
    .innerJoin(employeesTable, eq(employeesTable.id, employmentsTable.employeeId))
    .where(eq(payslipsTable.batchId, batchId))
    .orderBy(...orderBy)
    .limit(pagination.limit)
    .offset(pagination.offset);

  return rows.map((row) =>
    CompositesSchema.PayslipSummariesSchema.SelectPayslipSummariesSchema.parse(row),
  );
};
