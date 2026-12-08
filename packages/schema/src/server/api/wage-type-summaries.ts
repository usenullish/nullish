import * as z from "zod";
import { RecordsSchema } from "../../records";
import { CompositesSchema } from "../../composites";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const WageTypeSummarySchema =
  CompositesSchema.WageTypeSummariesSchema.SelectWageTypeSummariesSchema.extend({
    wageType: withAuditFieldsCodecs(RecordsSchema.Payroll.WageTypesSchema.SelectWageTypesSchema),
  });

export const GetWageTypeSummariesFiltersSchema =
  CompositesSchema.WageTypeSummariesSchema.FilterWageTypeSummariesSchema;

export const GetWageTypeSummariesFiltersQuerySchema =
  CompositesSchema.WageTypeSummariesSchema.FilterWageTypeSummariesSchema;

export const GetWageTypeSummariesResponseSchema = z.strictObject({
  data: z.array(WageTypeSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});
