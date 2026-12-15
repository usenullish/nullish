import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

const {
  SelectPayslipOrganizationContributionsSchema,
  UpdatePayslipOrganizationContributionsSchema,
} = RecordsSchema.Payroll.PayslipsSchema;

export const PayslipOrganizationContributionResponseSchema = withAuditFieldsCodecs(
  SelectPayslipOrganizationContributionsSchema,
).extend({
  base: BigIntCodec,
  amount: BigIntCodec,
});

export const GetPayslipOrganizationContributionResponseSchema = z.strictObject({
  contribution: PayslipOrganizationContributionResponseSchema.nullish(),
});

export const UpdatePayslipOrganizationContributionResponseSchema = z.strictObject({
  contribution: PayslipOrganizationContributionResponseSchema,
});

export const GetPayslipOrganizationContributionsRequestSchema =
  SelectPayslipOrganizationContributionsSchema;

export const UpdatePayslipOrganizationContributionRequestSchema =
  UpdatePayslipOrganizationContributionsSchema.extend({
    base: BigIntCodec.optional(),
  });
