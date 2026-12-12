import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { ExemptionWaiversSchema } from "../../../db/schemas/payroll/exemption-waivers";
import { ExemptionWaiverType } from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineExemptionWaiversEnums = {
  type: z.enum(ExemptionWaiverType),
};

export const SelectExemptionWaiversSchema = createSelectSchema(
  ExemptionWaiversSchema,
  refineExemptionWaiversEnums,
);

export const InsertExemptionWaiversSchema = createInsertSchema(
  ExemptionWaiversSchema,
  refineExemptionWaiversEnums,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employmentId: true,
});

export const UpdateExemptionWaiversSchema = createUpdateSchema(ExemptionWaiversSchema)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
    employmentId: true,
    type: true,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
