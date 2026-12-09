import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";
import {
  EmployeeResponseSchema,
  GetEmployeesFiltersQuerySchema,
  GetEmployeesFiltersSchema,
} from "./employees";

export const EmploymentResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.EmploymentsSchema.SelectEmploymentsSchema,
).extend({
  startOn: DateCodec,
  endOn: DateCodec.nullable(),
});

export const EmployeeSummarySchema = z.strictObject({
  employee: EmployeeResponseSchema,
  employments: z.array(EmploymentResponseSchema),
});

export const GetEmployeeSummariesResponseSchema = z.strictObject({
  data: z.array(EmployeeSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetEmployeeSummariesFiltersSchema = GetEmployeesFiltersSchema;
export const GetEmployeeSummariesFiltersQuerySchema = GetEmployeesFiltersQuerySchema;
