import * as z from "zod";
import { BigIntCodec, TimestampCodec } from "@usenullish/nullish-common";
import { CompositesSchema } from "../../composites";
import { PaginationResponseSchema } from "../common/query";

const {
  SelectPayslipLineContributionSummariesSchema,
  FilterPayslipLineContributionSummariesSchema,
} = CompositesSchema.PayslipLineContributionSummariesSchema;

const PayerResponseSchema = SelectPayslipLineContributionSummariesSchema.shape.employee.extend({
  amount: BigIntCodec.nullable(),
  createdAt: TimestampCodec.nullable(),
  updatedAt: TimestampCodec.nullable(),
});

export const PayslipLineContributionSummarySchema =
  SelectPayslipLineContributionSummariesSchema.extend({
    unitPrice: BigIntCodec.nullable(),
    base: BigIntCodec.nullable(),
    employee: PayerResponseSchema,
    employer: PayerResponseSchema,
  });

export const GetPayslipLineContributionSummariesResponseSchema = z.strictObject({
  data: z.array(PayslipLineContributionSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetPayslipLineContributionSummariesFiltersSchema =
  FilterPayslipLineContributionSummariesSchema;
export const GetPayslipLineContributionSummariesFiltersQuerySchema =
  GetPayslipLineContributionSummariesFiltersSchema;
