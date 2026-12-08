import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const EmployeeResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema,
).extend({
  bornOn: DateCodec,
  civilStatusOn: DateCodec.nullable(),
});

export const GetEmployeesResponseSchema = z.strictObject({
  data: z.array(EmployeeResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetEmployeesFiltersSchema =
  RecordsSchema.Payroll.EmployeesSchema.FilterEmployeesSchema;
export const GetEmployeesFiltersQuerySchema = GetEmployeesFiltersSchema;
