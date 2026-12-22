import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import {
  WageTypeContributionsSchema,
  WageTypeRecurrencesSchema,
  WageTypesSchema,
} from "../../../db/schemas/payroll/wage-types";
import { SystemWageTypesSchema } from "../../../db/schemas/payroll/wage-types-system";
import {
  SalaryCertificateBox,
  SystemWageTypePurpose,
  WageRecurrence,
  WageTypeContribution,
  WageTypeKind,
} from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineWageTypesEnums = {
  kind: z.enum(WageTypeKind),
  salaryCertificateBox: z.enum(SalaryCertificateBox).nullable(),
};

const refineWageTypeContributionsEnums = {
  contribution: z.enum(WageTypeContribution),
};

const refineWageTypeRecurrencesEnums = {
  recurrence: z.enum(WageRecurrence),
};

const refineSystemWageTypesEnums = {
  purpose: z.enum(SystemWageTypePurpose),
};

export const SelectWageTypesSchema = createSelectSchema(WageTypesSchema, refineWageTypesEnums);
export const InsertWageTypesSchema = createInsertSchema(WageTypesSchema, {
  ...refineWageTypesEnums,
  salaryCertificateBox: refineWageTypesEnums.salaryCertificateBox.optional(),
}).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});
export const UpdateWageTypesSchema = createUpdateSchema(WageTypesSchema, refineWageTypesEnums)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);

export const SelectWageTypeContributionsSchema = createSelectSchema(
  WageTypeContributionsSchema,
  refineWageTypeContributionsEnums,
);

export const SelectWageTypeRecurrencesSchema = createSelectSchema(
  WageTypeRecurrencesSchema,
  refineWageTypeRecurrencesEnums,
);

export const SelectSystemWageTypesSchema = createSelectSchema(
  SystemWageTypesSchema,
  refineSystemWageTypesEnums,
);
