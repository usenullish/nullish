import * as z from "zod";
import { RecordsSchema } from "../../records";

export const BatchPayslipsSchema = z.strictObject({
  count: z.number().int().nonnegative(),
  drafts: z.number().int().nonnegative(),
});

export const BatchTotalsSchema = z.strictObject({
  gross: z.bigint(),
  toPay: z.bigint(),
});

export const SelectBatchSummariesSchema = z.strictObject({
  batch: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema,
  payslips: BatchPayslipsSchema,
  baseCurrency: RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema.shape.currency,
  totals: BatchTotalsSchema,
});

export const FilterBatchSummariesSchema = z.strictObject({
  status: RecordsSchema.Payroll.BatchesSchema.SelectBatchesSchema.shape.status.optional(),
  year: z.number().int().optional(),
});
