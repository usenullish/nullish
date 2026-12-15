import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectPayslipStatutoryContributionsSchema, UpdatePayslipStatutoryContributionsSchema } =
  RecordsSchema.Payroll.PayslipsSchema;

export const PayslipStatutoryContributionResponseSchema = withAuditFieldsCodecs(
  SelectPayslipStatutoryContributionsSchema,
).extend({
  base: BigIntCodec,
  amount: BigIntCodec,
});

export const GetPayslipStatutoryContributionResponseSchema = z.strictObject({
  contribution: PayslipStatutoryContributionResponseSchema.nullish(),
});

export const UpdatePayslipStatutoryContributionResponseSchema = z.strictObject({
  contribution: PayslipStatutoryContributionResponseSchema,
});

export const GetPayslipStatutoryContributionsRequestSchema =
  SelectPayslipStatutoryContributionsSchema;

export const UpdatePayslipStatutoryContributionRequestSchema =
  UpdatePayslipStatutoryContributionsSchema.extend({
    base: BigIntCodec.optional(),
  });
