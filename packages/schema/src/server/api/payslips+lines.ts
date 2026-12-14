import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

export const PayslipLineResponseSchema = withAuditFieldsCodecs(
  RecordsSchema.Payroll.PayslipsSchema.SelectPayslipLinesSchema,
).extend({
  unitPrice: BigIntCodec,
  amount: BigIntCodec,
});

export const GetPayslipLinesResponseSchema = z.strictObject({
  data: z.array(PayslipLineResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
