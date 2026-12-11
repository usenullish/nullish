import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const {
  SelectStatutoryAdminCostRatesSchema,
  InsertStatutoryAdminCostRatesSchema,
  UpdateStatutoryAdminCostRatesSchema,
} = RecordsSchema.Payroll.StatutoryAdminCostRatesSchema;

const withCodecs = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.extend({
    startOn: DateCodec,
    endOn: DateCodec.nullable(),
  });

const withOptionalCodecs = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.extend({
    startOn: DateCodec.optional(),
    endOn: DateCodec.nullish(),
  });

export const StatutoryAdminCostRatesResponseSchema = withCodecs(
  withAuditFieldsCodecs(SelectStatutoryAdminCostRatesSchema),
);

export const GetStatutoryAdminCostRatesResponseSchema = z.strictObject({
  data: z.array(StatutoryAdminCostRatesResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetStatutoryAdminCostRateResponseSchema = z.strictObject({
  rate: StatutoryAdminCostRatesResponseSchema.nullish(),
});
export const CreateStatutoryAdminCostRateResponseSchema = z.strictObject({
  rate: StatutoryAdminCostRatesResponseSchema,
});
export const UpdateStatutoryAdminCostRateResponseSchema =
  CreateStatutoryAdminCostRateResponseSchema;

export const GetStatutoryAdminCostRatesRequestSchema = withCodecs(
  SelectStatutoryAdminCostRatesSchema,
);
export const CreateStatutoryAdminCostRateRequestSchema = InsertStatutoryAdminCostRatesSchema.extend(
  {
    startOn: DateCodec,
    endOn: DateCodec.nullish(),
  },
);
export const UpdateStatutoryAdminCostRateRequestSchema = withOptionalCodecs(
  UpdateStatutoryAdminCostRatesSchema,
);
