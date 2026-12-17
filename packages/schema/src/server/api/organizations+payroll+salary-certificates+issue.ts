import * as z from "zod";
import { JobsSchema } from "../../jobs";
import { ServicesSchema } from "../../services";

export const IssueSalaryCertificatesRequestSchema =
  ServicesSchema.PayrollSchema.IssueSalaryCertificatesArgsSchema;

export const IssueSalaryCertificatesJobStateResponseSchema =
  JobsSchema.IssueSalaryCertificatesSchema.IssueSalaryCertificatesJobStateSchema;

export const IssueSalaryCertificatesResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});
