import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";
import { EmployeeResponseSchema } from "./employees";

export const PayslipResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.PayslipsSchema.SelectPayslipsSchema,
).extend({
  startOn: DateCodec,
  endOn: DateCodec,
});

export const PayslipAggregatesResponseSchema =
  RecordsSchema.Payroll.PayslipAggregatesSchema.SelectPayslipAggregatesSchema.pick({
    grossAmount: true,
    toPayAmount: true,
  }).extend({
    grossAmount: BigIntCodec,
    toPayAmount: BigIntCodec,
  });

export const PayslipSummarySchema = z.strictObject({
  payslip: PayslipResponseSchema,
  employee: EmployeeResponseSchema,
  aggregates: PayslipAggregatesResponseSchema,
});

export const GetPayslipSummaryResponseSchema = z.strictObject({
  payslipSummary: PayslipSummarySchema.nullish(),
});

export const GetPayslipSummariesResponseSchema = z.strictObject({
  data: z.array(PayslipSummarySchema),
  pagination: PaginationResponseSchema.optional(),
});
