import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import { PayrollSettingsSchema } from "../../../db/schemas/core/payroll";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

export const SelectPayrollSettingsSchema = createSelectSchema(PayrollSettingsSchema);

export const InsertPayrollSettingsSchema = createInsertSchema(PayrollSettingsSchema).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});
