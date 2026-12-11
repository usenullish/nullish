import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import { ExemptionWaiversSchema } from "../../../db/schemas/payroll/exemption-waivers";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

export const SelectExemptionWaiversSchema = createSelectSchema(ExemptionWaiversSchema);

export const InsertExemptionWaiversSchema = createInsertSchema(ExemptionWaiversSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employmentId: true,
});
