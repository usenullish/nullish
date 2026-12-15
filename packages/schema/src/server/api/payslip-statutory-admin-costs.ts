import * as z from "zod";
import { BigIntCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectPayslipStatutoryAdminCostsSchema, UpdatePayslipStatutoryAdminCostsSchema } =
  RecordsSchema.Payroll.PayslipsSchema;

export const PayslipStatutoryAdminCostResponseSchema = withAuditFieldsCodecs(
  SelectPayslipStatutoryAdminCostsSchema,
).extend({
  base: BigIntCodec,
  amount: BigIntCodec,
});

export const GetPayslipStatutoryAdminCostResponseSchema = z.strictObject({
  contribution: PayslipStatutoryAdminCostResponseSchema.nullish(),
});

export const UpdatePayslipStatutoryAdminCostResponseSchema = z.strictObject({
  contribution: PayslipStatutoryAdminCostResponseSchema,
});

export const GetPayslipStatutoryAdminCostsRequestSchema = SelectPayslipStatutoryAdminCostsSchema;

export const UpdatePayslipStatutoryAdminCostRequestSchema =
  UpdatePayslipStatutoryAdminCostsSchema.extend({
    base: BigIntCodec.optional(),
  });
