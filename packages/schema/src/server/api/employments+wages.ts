import * as z from "zod";
import { BigIntCodec, DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectWagesSchema, InsertWagesSchema, UpdateWagesSchema, FilterWagesSchema } =
  RecordsSchema.Payroll.WagesSchema;

export const WageResponseSchema = withAuditFieldsCodecs(SelectWagesSchema).extend({
  startOn: DateCodec,
  endOn: DateCodec.nullable(),
  unitPrice: BigIntCodec,
});

export const GetWagesResponseSchema = z.strictObject({
  data: z.array(WageResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetWageResponseSchema = z.strictObject({
  wage: WageResponseSchema.nullish(),
});
export const CreateWageResponseSchema = z.strictObject({
  wage: WageResponseSchema,
});
export const UpdateWageResponseSchema = CreateWageResponseSchema;

export const GetWagesRequestSchema = SelectWagesSchema;
export const CreateWageRequestSchema = InsertWagesSchema.extend({
  startOn: DateCodec,
  endOn: DateCodec.nullish(),
  unitPrice: BigIntCodec,
});
export const GetWagesFiltersSchema = FilterWagesSchema;
export const GetWagesFiltersQuerySchema = GetWagesFiltersSchema.extend({
  year: z.coerce.number().int().optional(),
});

export const UpdateWageRequestSchema = UpdateWagesSchema.extend({
  startOn: DateCodec.optional(),
  endOn: DateCodec.nullish(),
  unitPrice: BigIntCodec.optional(),
});
