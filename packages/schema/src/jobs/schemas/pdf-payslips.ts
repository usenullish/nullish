import * as z from "zod";
import { JobPayloadSchema } from "./common";
import { PayPayslipsPayloadSchema } from "./pay-payslips";
import { createScheduledJobStateSchema } from "../_builders";
import { DefaultTemplateLanguage } from "../../db/constants/documents";
import { PdfPayslipsOutput } from "../_constants";

export const PdfPayslipsPayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  ...PayPayslipsPayloadSchema.pick({ batchId: true, payslipIds: true }).shape,
  language: z
    .enum(DefaultTemplateLanguage)
    .describe("The language of the default template provided by Nullish"),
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
