import * as z from "zod";
import { CompositesSchema } from "../../composites";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectWageTypesSchema, InsertWageTypesSchema, UpdateWageTypesSchema } =
  CompositesSchema.WageTypesSchema;

export const WageTypeResponseSchema = withAuditFieldsCodecs(SelectWageTypesSchema);

export const GetWageTypeResponseSchema = z.strictObject({
  wageType: WageTypeResponseSchema.nullish(),
});
export const CreateWageTypeResponseSchema = z.strictObject({
  wageType: WageTypeResponseSchema,
});
export const UpdateWageTypeResponseSchema = CreateWageTypeResponseSchema;

export const GetWageTypesRequestSchema = SelectWageTypesSchema;
export const CreateWageTypeRequestSchema = InsertWageTypesSchema;
export const UpdateWageTypeRequestSchema = UpdateWageTypesSchema;
