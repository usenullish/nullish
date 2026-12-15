import * as z from "zod";
import { SelectBatchesSchema } from "../../records/schemas/payroll/batches";
import { EmptyJobResultSchema, JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";

export const IssuePayslipsPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  batchId: SelectBatchesSchema.shape.id,
});

export const IssuePayslipsResultSchema = EmptyJobResultSchema;

export const IssuePayslipsJobStateSchema = createScheduledJobStateSchema({
  schema: IssuePayslipsResultSchema,
});
