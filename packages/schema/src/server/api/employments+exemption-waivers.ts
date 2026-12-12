import * as z from "zod";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const { SelectExemptionWaiversSchema, InsertExemptionWaiversSchema, UpdateExemptionWaiversSchema } =
  RecordsSchema.Payroll.ExemptionWaiversSchema;

export const ExemptionWaiverResponseSchema = withAuditFieldsCodecs(SelectExemptionWaiversSchema);

export const GetExemptionWaiversResponseSchema = z.strictObject({
  data: z.array(ExemptionWaiverResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const CreateExemptionWaiverResponseSchema = z.strictObject({
  waiver: ExemptionWaiverResponseSchema,
});
export const UpdateExemptionWaiverResponseSchema = CreateExemptionWaiverResponseSchema;

export const GetExemptionWaiversRequestSchema = SelectExemptionWaiversSchema;
export const CreateExemptionWaiverRequestSchema = InsertExemptionWaiversSchema;
export const UpdateExemptionWaiverRequestSchema = UpdateExemptionWaiversSchema;
