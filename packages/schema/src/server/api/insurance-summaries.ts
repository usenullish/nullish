import * as z from "zod";
import { DateCodec, DateStringCodec } from "@usenullish/nullish-common";
import { CompositesSchema } from "../../composites";
import { PaginationResponseSchema } from "../common/query";
import { EmployeeResponseSchema } from "./employees";
import { EmploymentResponseSchema } from "./employee-summaries";
import { EmploymentContributionResponseSchema } from "./employments+contributions";
import { IndividualContributionAmountResponseSchema } from "./employments+individual-contribution-amounts";

export const InsuranceSummarySchema = z.strictObject({
  employment: EmploymentResponseSchema,
  employee: EmployeeResponseSchema,
  contributions: z.array(EmploymentContributionResponseSchema),
  amounts: z.array(IndividualContributionAmountResponseSchema),
});

export const GetInsuranceSummariesResponseSchema = z.strictObject({
  data: z.array(InsuranceSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetInsuranceSummariesFiltersSchema =
  CompositesSchema.InsuranceSummariesSchema.FilterInsuranceSummariesSchema.extend({
    validOn: DateCodec.optional(),
  });

export const GetInsuranceSummariesFiltersQuerySchema =
  CompositesSchema.InsuranceSummariesSchema.FilterInsuranceSummariesSchema.extend({
    validOn: DateStringCodec.optional(),
  });
