import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectEmployeeSummariesSchema = z.strictObject({
  employee: RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
  employments: z.array(RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema),
  position: RecordsSchema.Payroll.EmploymentsSchema.SelectPositionsSchema.nullable(),
  certificates: z.array(
    RecordsSchema.Payroll.SalaryCertificatesSchema.SelectSalaryCertificatesSchema,
  ),
});

export const FilterEmployeeSummariesSchema =
  RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema;
