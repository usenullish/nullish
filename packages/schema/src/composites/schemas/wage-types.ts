import * as z from "zod";
import { RecordsSchema } from "../../records";

const {
  SelectWageTypesSchema: SelectRecordWageTypesSchema,
  InsertWageTypesSchema: InsertRecordWageTypesSchema,
  UpdateWageTypesSchema: UpdateRecordWageTypesSchema,
  SelectWageTypeContributionsSchema,
  SelectWageTypeRecurrencesSchema,
} = RecordsSchema.Payroll.WageTypesSchema;

const ContributionsSchema = z.array(SelectWageTypeContributionsSchema.shape.contribution);

const RecurrencesSchema = z.array(SelectWageTypeRecurrencesSchema.shape.recurrence);

const NotEmptyRecurrencesSchema = RecurrencesSchema.min(1);

export const SelectWageTypesSchema = SelectRecordWageTypesSchema.extend({
  contributions: ContributionsSchema,
  recurrences: RecurrencesSchema,
});

export const InsertWageTypesSchema = InsertRecordWageTypesSchema.extend({
  contributions: ContributionsSchema,
  recurrences: NotEmptyRecurrencesSchema,
});

export const UpdateWageTypesSchema = UpdateRecordWageTypesSchema.extend({
  contributions: ContributionsSchema.optional(),
  recurrences: NotEmptyRecurrencesSchema.optional(),
});
