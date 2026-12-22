import { RecordsSchema } from "../../records";
import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";

export const CurrencySchema = RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema;

export const GetCurrenciesResponseSchema = z.strictObject({
  data: z.array(CurrencySchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetCurrencyResponseSchema = z.strictObject({
  currency: CurrencySchema.nullish(),
});

export const GetCurrenciesRequestSchema =
  RecordsSchema.Core.CurrenciesSchema.SelectCurrenciesSchema;
