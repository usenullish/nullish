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

export const GetEmployeeResponseSchema = z.strictObject({
  employee: EmployeeResponseSchema.nullish(),
});
export const CreateEmployeeResponseSchema = z.strictObject({
  employee: EmployeeResponseSchema,
});

export const GetEmployeesRequestSchema =
  RecordsSchema.Payroll.EmployeesSchema.SelectEmployeesSchema;
export const CreateEmployeeRequestSchema =
  RecordsSchema.Payroll.EmployeesSchema.InsertEmployeesSchema.extend({
    bornOn: DateCodec,
    civilStatusOn: DateCodec.nullish(),
  });

export const UpdateEmployeeResponseSchema = CreateEmployeeResponseSchema;

export const UpdateEmployeeRequestSchema =
  RecordsSchema.Payroll.EmployeesSchema.UpdateEmployeesSchema.extend({
    bornOn: DateCodec.optional(),
    civilStatusOn: DateCodec.nullish(),
  });
