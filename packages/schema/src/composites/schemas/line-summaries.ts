import * as z from "zod";
import { RecordsSchema } from "../../records";

export const SelectLineSummariesSchema = z.strictObject({
  line: RecordsSchema.Billing.InvoicesSchema.SelectLinesSchema,
  amount: z.bigint(),
});
