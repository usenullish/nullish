import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectPayslipSummariesSchema = z.strictObject({
  payslip: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
  employee: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
  aggregates: RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema.pick({
    grossAmount: true,
    toPayAmount: true,
  }),
});
