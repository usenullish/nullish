import * as z from "zod";
import { PaginationResponseSchema } from "../common/query";
import {
  BankMovementSchema,
  GetBankMovementsFiltersQuerySchema,
  GetBankMovementsFiltersSchema,
} from "./bank-movements";
import { InvoiceSummarySchema } from "./invoice-summaries";
import { PayslipSummarySchema } from "./payslip-summaries";

export const BankMovementSuggestionSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("invoice"),
    invoiceSummary: InvoiceSummarySchema,
  }),
  z.strictObject({
    type: z.literal("payslip"),
    payslipSummary: PayslipSummarySchema,
  }),
]);

export const BankMovementSummarySchema = z.strictObject({
  movement: BankMovementSchema,
  suggestion: BankMovementSuggestionSchema.nullable(),
});

export const GetBankMovementSummariesResponseSchema = z.strictObject({
  data: z.array(BankMovementSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});

export const GetBankMovementSummariesFiltersSchema = GetBankMovementsFiltersSchema;
export const GetBankMovementSummariesFiltersQuerySchema = GetBankMovementsFiltersQuerySchema;
