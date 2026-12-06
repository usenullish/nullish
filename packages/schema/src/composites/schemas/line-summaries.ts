import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectLineSummariesSchema = z.strictObject({
  ...RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema.shape,
  amount: z.bigint(),
});

export const FilterLineSummariesSchema = RecordsSchema.Billing.InvoicesSchema.FilterLinesSchema;
