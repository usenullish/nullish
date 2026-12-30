import * as z from "zod";
import { RecordsSchema } from "../../records";

const {
  SelectWageTypesSchema: SelectRecordWageTypesSchema,
  InsertWageTypesSchema: InsertRecordWageTypesSchema,
  UpdateWageTypesSchema: UpdateRecordWageTypesSchema,
  SelectWageTypeContributionsSchema,
  SelectWageTypeRecurrencesSchema,
} = RecordsSchema.Payroll.WageTypesSchema;

const { contribution } = SelectWageTypeContributionsSchema.shape;
const { recurrence } = SelectWageTypeRecurrencesSchema.shape;

const ContributionsSchema = z.array(contribution).max(contribution.options.length);

const RecurrencesSchema = z.array(recurrence).max(recurrence.options.length);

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
