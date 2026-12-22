import * as z from "zod";
import { NotEmptyStringSchema } from "@usenullish/nullish-common";
import { RecordsSchema } from "../../records";

const {
  SelectWageTypesSchema,
  SelectWageTypeContributionsSchema,
  SelectWageTypeRecurrencesSchema,
  SelectSystemWageTypesSchema,
} = RecordsSchema.Payroll.WageTypesSchema;

export const SelectWageTypeSummariesSchema = z.strictObject({
  wageType: SelectWageTypesSchema,
  contributions: z.array(SelectWageTypeContributionsSchema.shape.contribution),
  recurrences: z.array(SelectWageTypeRecurrencesSchema.shape.recurrence),
  systemPurpose: SelectSystemWageTypesSchema.shape.purpose.nullable(),
});

export const FilterWageTypeSummariesSchema = z.strictObject({
  kind: SelectWageTypesSchema.shape.kind.optional(),
  search: NotEmptyStringSchema.optional(),
});
