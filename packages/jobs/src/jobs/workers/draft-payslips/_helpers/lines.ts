import { DbSchema, WageTypeKind } from "@usenullish/nullish-schema/db";
import { sql } from "drizzle-orm";

const payslipLinesTable = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypesTable = DbSchema.Payroll.WageTypes.WageTypesSchema;

// The sum of the payslip lines, the deductions subtracted
export const sumLines = () =>
  sql`sum(case when ${wageTypesTable.kind} = ${WageTypeKind.DEDUCTION} then -${payslipLinesTable.amount} else ${payslipLinesTable.amount} end)`.mapWith(
    payslipLinesTable.amount,
  );
