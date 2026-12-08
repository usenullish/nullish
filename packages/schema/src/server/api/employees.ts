import * as z from "zod";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const EmployeeResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
);

export const GetEmployeesResponseSchema = z.strictObject({
  data: z.array(EmployeeResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetEmployeesFiltersSchema =
  RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema;
export const GetEmployeesFiltersQuerySchema = GetEmployeesFiltersSchema;
