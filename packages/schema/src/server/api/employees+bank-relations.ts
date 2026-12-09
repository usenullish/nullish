import * as z from "zod";
import { TimestampCodec } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";
import { PaginationResponseSchema } from "../common/query";
import { withAuditFieldsCodecs } from "./_audit";

const {
  FilterEmployeeBankRelationsSchema,
  SelectEmployeeBankRelationsSchema,
  InsertEmployeeBankRelationsSchema,
  UpdateEmployeeBankRelationsSchema,
} = RecordsSchema.Payroll.EmployeeBankRelationsSchema;

export const EmployeeBankRelationResponseSchema = withAuditFieldsCodecs(
  SelectEmployeeBankRelationsSchema,
).extend({
  disabledAt: TimestampCodec.nullable(),
});

export const GetEmployeeBankRelationsResponseSchema = z.strictObject({
  data: z.array(EmployeeBankRelationResponseSchema),
  pagination: PaginationResponseSchema.optional(),
});
export const GetEmployeeBankRelationResponseSchema = z.strictObject({
  bankRelation: EmployeeBankRelationResponseSchema.nullish(),
});
export const CreateEmployeeBankRelationResponseSchema = z.strictObject({
  bankRelation: EmployeeBankRelationResponseSchema,
});
export const UpdateEmployeeBankRelationResponseSchema = CreateEmployeeBankRelationResponseSchema;

export const GetEmployeeBankRelationsRequestSchema = SelectEmployeeBankRelationsSchema;
export const CreateEmployeeBankRelationRequestSchema = InsertEmployeeBankRelationsSchema;
export const UpdateEmployeeBankRelationRequestSchema = UpdateEmployeeBankRelationsSchema.extend({
  disabledAt: TimestampCodec.nullish(),
});

export const GetEmployeeBankRelationsFiltersSchema = FilterEmployeeBankRelationsSchema;
export const GetEmployeeBankRelationsFiltersQuerySchema =
  GetEmployeeBankRelationsFiltersSchema.extend({
    includeDisabled: z.stringbool().optional(),
  });
