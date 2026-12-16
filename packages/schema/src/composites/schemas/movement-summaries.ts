import * as z from "zod";
import { RecordsSchema } from "../../records";
import { SelectInvoiceSummariesSchema } from "./invoice-summaries";

export const SuggestionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("invoice"),
    invoiceSummary: SelectInvoiceSummariesSchema,
  }),
]);

export const SelectMovementSummariesSchema = z.strictObject({
  movement: RecordsSchema.Banking.MovementsSchema.SelectMovementsSchema,
  suggestion: SuggestionSchema.nullable(),
});

export const FilterMovementSummariesSchema =
  RecordsSchema.Banking.MovementsSchema.FilterMovementsSchema;
