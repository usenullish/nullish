import * as z from "zod";
import { JobsSchema } from "../../jobs";

export const DraftPayslipsRequestSchema =
  JobsSchema.DraftPayslipsSchema.DraftPayslipsPayloadSchema.pick({
    exchangeRates: true,
  });

export const DraftPayslipsJobStateResponseSchema =
  JobsSchema.DraftPayslipsSchema.DraftPayslipsJobStateSchema;

export const DraftPayslipsResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});
