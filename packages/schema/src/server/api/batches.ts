import * as z from "zod";
import { DateCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectBatchesSchema, InsertBatchesSchema, UpdateBatchesSchema } =
  RecordsSchema.Payroll.BatchesSchema;

export const BatchResponseSchema = withAuditFieldsCodecs(SelectBatchesSchema).extend({
  startOn: DateCodec,
  endOn: DateCodec,
});

export const GetBatchesResponseSchema = z.strictObject({
  data: z.array(BatchResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetBatchResponseSchema = z.strictObject({
  batch: BatchResponseSchema.nullish(),
});
export const CreateBatchResponseSchema = z.strictObject({
  batch: BatchResponseSchema,
});
export const UpdateBatchResponseSchema = CreateBatchResponseSchema;

export const GetBatchesRequestSchema = SelectBatchesSchema;
export const CreateBatchRequestSchema = InsertBatchesSchema.extend({
  startOn: DateCodec,
  endOn: DateCodec,
});
export const UpdateBatchRequestSchema = UpdateBatchesSchema.extend({
  startOn: DateCodec.optional(),
  endOn: DateCodec.optional(),
});
