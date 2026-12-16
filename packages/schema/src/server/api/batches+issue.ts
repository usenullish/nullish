import * as z from "zod";
import { JobsSchema } from "../../jobs";

export const IssuePayslipsJobStateResponseSchema =
  JobsSchema.IssuePayslipsSchema.IssuePayslipsJobStateSchema;

export const IssuePayslipsResponseSchema = z.strictObject({
  status: z.literal("queued"),
  ...JobsSchema.CommonSchema.ScheduledJobSchema.shape,
});
