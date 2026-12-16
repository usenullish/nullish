import * as z from "zod";
import { SelectBankRelationsSchema } from "../../records/schemas/core/bank";
import { SelectBatchesSchema } from "../../records/schemas/payroll/batches";
import { SelectPayslipsSchema } from "../../records/schemas/payroll/payslips";
import { EmptyJobResultSchema, JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";

export const PayPayslipsPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  batchId: SelectBatchesSchema.shape.id,
  payslipIds: z.array(SelectPayslipsSchema.shape.id).min(1),
  currency: SelectPayslipsSchema.shape.currency,
  exchangeRate: SelectPayslipsSchema.shape.exchangeRate,
  validOn: z.iso.date().nullable(),
  bankRelationId: SelectBankRelationsSchema.shape.id.nullable(),
});

export const PayPayslipsResultSchema = EmptyJobResultSchema;

export const PayPayslipsJobStateSchema = createScheduledJobStateSchema({
  schema: PayPayslipsResultSchema,
});
