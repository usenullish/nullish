import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { CompositesSchema } from "../../composites";
import { BatchResponseSchema } from "./batches";
import { PaginationResponseSchema } from "../common/query";

const BatchTotalsSchema = z.strictObject({
  gross: BigIntCodec,
  toPay: BigIntCodec,
});

export const BatchSummarySchema =
  CompositesSchema.BatchSummariesSchema.SelectBatchSummariesSchema.extend({
    batch: BatchResponseSchema,
    totals: BatchTotalsSchema,
  });

export const GetBatchSummaryResponseSchema = z.strictObject({
  batchSummary: BatchSummarySchema.nullish(),
});

export const GetBatchSummariesResponseSchema = z.strictObject({
  data: z.array(BatchSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetBatchSummariesFiltersSchema =
  CompositesSchema.BatchSummariesSchema.FilterBatchSummariesSchema;
export const GetBatchSummariesFiltersQuerySchema = GetBatchSummariesFiltersSchema.extend({
  year: z.coerce.number().int().optional(),
});
