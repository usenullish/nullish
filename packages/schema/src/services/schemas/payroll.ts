import * as z from "zod";
import { JobsSchema } from "../../jobs";
import { RecordsSchema } from "../../records";

export const DraftPayslipsResultSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("queued"),
    ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
  }),
  z.strictObject({
    status: z.literal("rejected"),
    exchangeRates: z.array(RecordsSchema.Payroll.WagesSchema.SelectWagesSchema.shape.currency),
  }),
]);
