import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { PaginationResponseSchema } from "../common/query";
import {
  GetLinesFiltersQuerySchema,
  GetLinesFiltersSchema,
  LinesResponseSchema,
} from "./invoices+lines";

export const LineSummarySchema = LinesResponseSchema.extend({
  amount: BigIntCodec,
});

export const GetLineSummariesResponseSchema = z.strictObject({
  data: z.array(LineSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetLineSummariesFiltersSchema = GetLinesFiltersSchema;
export const GetLineSummariesFiltersQuerySchema = GetLinesFiltersQuerySchema;
