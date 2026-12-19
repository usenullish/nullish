import * as z from "zod";
import { SelectInvoicesSchema } from "../../records/schemas/billing/invoices";
import { SelectBankRelationsSchema } from "../../records/schemas/core/bank";
import { JobPayloadSchema } from "./common";
import { createScheduledJobStateSchema } from "../_builders";
import { PdfTemplateSchema } from "./_template";

export const PdfInvoicePayloadSchema = z.strictObject({
  ...JobPayloadSchema.shape,
  invoiceId: SelectInvoicesSchema.shape.id,
  template: PdfTemplateSchema,
  bankRelationId: SelectBankRelationsSchema.shape.id.nullish(),
});

export const PdfInvoiceResultSchema = z.strictObject({
  documentId: z.uuid(),
});

export const PdfInvoiceJobStateSchema = createScheduledJobStateSchema({
  schema: PdfInvoiceResultSchema,
});
