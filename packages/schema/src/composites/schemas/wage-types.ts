import * as z from "zod";
import { RecordsSchema } from "../../records";

const {
  SelectWageTypesSchema: SelectRecordWageTypesSchema,
  InsertWageTypesSchema: InsertRecordWageTypesSchema,
  UpdateWageTypesSchema: UpdateRecordWageTypesSchema,
  SelectWageTypeContributionsSchema,
} = RecordsSchema.Payroll.WageTypesSchema;

const ContributionsSchema = z.array(SelectWageTypeContributionsSchema.shape.contribution);

export const SelectWageTypesSchema = SelectRecordWageTypesSchema.extend({
  contributions: ContributionsSchema,
});

export const InsertWageTypesSchema = InsertRecordWageTypesSchema.extend({
  contributions: ContributionsSchema,
});

export const UpdateWageTypesSchema = UpdateRecordWageTypesSchema.extend({
  contributions: ContributionsSchema.optional(),
});
