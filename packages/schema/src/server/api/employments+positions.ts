import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const {
  SelectPositionsSchema,
  InsertPositionsSchema,
  UpdatePositionsSchema,
  FilterPositionsSchema,
} = RecordsSchema.Payroll.EmploymentsSchema;

export const PositionResponseSchema = withAuditFieldsCodecs(SelectPositionsSchema).extend({
  startOn: DateCodec,
  endOn: DateCodec.nullable(),
});

export const GetPositionsResponseSchema = z.strictObject({
  data: z.array(PositionResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetPositionResponseSchema = z.strictObject({
  position: PositionResponseSchema.nullish(),
});
export const CreatePositionResponseSchema = z.strictObject({
  position: PositionResponseSchema,
});
export const UpdatePositionResponseSchema = CreatePositionResponseSchema;

export const GetPositionsRequestSchema = SelectPositionsSchema;
export const CreatePositionRequestSchema = InsertPositionsSchema.extend({
  startOn: DateCodec,
  endOn: DateCodec.nullish(),
});
export const GetPositionsFiltersSchema = FilterPositionsSchema;
export const GetPositionsFiltersQuerySchema = GetPositionsFiltersSchema.extend({
  includeEnded: z.stringbool().optional(),
});

export const UpdatePositionRequestSchema = UpdatePositionsSchema.extend({
  startOn: DateCodec.optional(),
  endOn: DateCodec.nullish(),
});
