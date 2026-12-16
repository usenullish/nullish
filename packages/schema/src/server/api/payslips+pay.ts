import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { ServicesSchema } from "../../services";
import { PayslipResponseSchema } from "./payslip-summaries";

export const PayPayslipRequestSchema = ServicesSchema.PayrollSchema.PayPayslipArgsSchema.extend({
  validOn: DateCodec.nullable(),
});

export const PayPayslipResponseSchema = z.strictObject({
  payslip: PayslipResponseSchema,
});
