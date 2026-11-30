import { ServicesSchema } from "../../services";
import { CreateInvoiceResponseSchema } from "./invoices";
import { DateCodec } from "@usenullish/nullish-common";

export const CopyInvoiceRequestSchema = ServicesSchema.InvoicesSchema.CopyInvoiceArgsSchema.extend({
  issueOn: DateCodec,
});

export const CopyInvoiceResponseSchema = CreateInvoiceResponseSchema;
