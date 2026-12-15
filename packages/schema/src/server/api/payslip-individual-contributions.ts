import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectPayslipIndividualContributionsSchema, UpdatePayslipIndividualContributionsSchema } =
  RecordsSchema.Payroll.PayslipsSchema;

export const PayslipIndividualContributionResponseSchema = withAuditFieldsCodecs(
  SelectPayslipIndividualContributionsSchema,
).extend({
  amount: BigIntCodec,
});

export const GetPayslipIndividualContributionResponseSchema = z.strictObject({
  contribution: PayslipIndividualContributionResponseSchema.nullish(),
});

export const UpdatePayslipIndividualContributionResponseSchema = z.strictObject({
  contribution: PayslipIndividualContributionResponseSchema,
});

export const GetPayslipIndividualContributionsRequestSchema =
  SelectPayslipIndividualContributionsSchema;

export const UpdatePayslipIndividualContributionRequestSchema =
  UpdatePayslipIndividualContributionsSchema.omit({ amountMethod: true }).extend({
    amount: BigIntCodec,
  });
