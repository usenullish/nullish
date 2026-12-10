import * as z from "zod";
import { SelectBatchesSchema } from "../../records/schemas/payroll/batches";
import { SelectPayslipsSchema } from "../../records/schemas/payroll/payslips";
import { EmptyJobResultSchema, JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";

export const DraftPayslipsPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  batchId: SelectBatchesSchema.shape.id,
  exchangeRates: z.array(
    z.strictObject({
      currency: SelectPayslipsSchema.shape.currency,
      exchangeRate: SelectPayslipsSchema.shape.exchangeRate,
    }),
  ),
});

export const DraftPayslipsResultSchema = EmptyJobResultSchema;

export const DraftPayslipsJobStateSchema = createScheduledJobStateSchema({
  schema: DraftPayslipsResultSchema,
});
