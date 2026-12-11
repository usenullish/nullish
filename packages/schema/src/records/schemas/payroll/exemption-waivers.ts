import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { ExemptionWaiversSchema } from "../../../db/schemas/payroll/exemption-waivers";
import { ExemptionWaiverType } from "../../../db";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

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
