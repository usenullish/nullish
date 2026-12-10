import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { EmploymentResponseSchema } from "./employee-summaries";

export { EmploymentResponseSchema };

const { FilterEmploymentsSchema, SelectEmploymentsSchema, UpdateEmploymentsSchema } =
  RecordsSchema.Payroll.EmploymentsSchema;

export const GetEmploymentsResponseSchema = z.strictObject({
  data: z.array(EmploymentResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetEmploymentResponseSchema = z.strictObject({
  employment: EmploymentResponseSchema.nullish(),
});
export const UpdateEmploymentResponseSchema = z.strictObject({
  employment: EmploymentResponseSchema,
});

export const GetEmploymentsRequestSchema = SelectEmploymentsSchema;
export const UpdateEmploymentRequestSchema = UpdateEmploymentsSchema.extend({
  startOn: DateCodec.optional(),
  endOn: DateCodec.nullish(),
});

export const GetEmploymentsFiltersSchema = FilterEmploymentsSchema;
export const GetEmploymentsFiltersQuerySchema = GetEmploymentsFiltersSchema.extend({
  includeEnded: z.stringbool().optional(),
});
