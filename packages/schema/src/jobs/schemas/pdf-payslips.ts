import * as z from "zod";
import { JobPayloadSchema } from "./common";
import { PayPayslipsPayloadSchema } from "./pay-payslips";
import { createScheduledJobStateSchema } from "../_builders";
import { PdfPayslipsOutput } from "../_constants";
import { PdfTemplateSchema } from "./_template";

export const PdfPayslipsPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  ...PayPayslipsPayloadSchema.pick({ batchId: true, payslipIds: true }).shape,
  template: PdfTemplateSchema,
  output: z
    .enum(PdfPayslipsOutput)
    .describe("One PDF with every payslip, or one PDF per payslip in a zip"),
});

export const PdfPayslipsResultSchema = z.strictObject({
  documentId: z.uuid(),
});

export const PdfPayslipsJobStateSchema = createScheduledJobStateSchema({
  schema: PdfPayslipsResultSchema,
});
