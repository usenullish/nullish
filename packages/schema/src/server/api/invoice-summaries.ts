import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import { BigIntCodec } from "@usenullish/nullish-common";
import { CompositesSchema } from "../../composites";
import { ClientBillingSettingsResponseSchema } from "./clients+billing+settings";
import { GetInvoicesFiltersQuerySchema, GetInvoicesFiltersSchema, InvoiceSchema } from "./invoices";

const InvoiceTotalsSchema = z.strictObject({
  roundingDifference: BigIntCodec,
  subtotal: BigIntCodec,
  vat: BigIntCodec,
  total: BigIntCodec,
});

const InvoiceBalanceSchema = z.strictObject({
  paid: BigIntCodec,
  remaining: BigIntCodec,
});

export const InvoiceSummarySchema = z.strictObject({
  invoice: InvoiceSchema,
  client: CompositesSchema.InvoiceSummariesSchema.InvoiceClientSchema,
  clientBillingSettings: ClientBillingSettingsResponseSchema.nullable(),
  amounts: z.strictObject({
    totals: InvoiceTotalsSchema,
    balance: InvoiceBalanceSchema,
  }),
});

export const GetInvoiceSummariesResponseSchema = z.strictObject({
  data: z.array(InvoiceSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetInvoiceSummaryResponseSchema = z.strictObject({
  invoiceSummary: InvoiceSummarySchema.nullish(),
});

export const GetInvoiceSummariesFiltersSchema = GetInvoicesFiltersSchema;
export const GetInvoiceSummariesFiltersQuerySchema = GetInvoicesFiltersQuerySchema;
