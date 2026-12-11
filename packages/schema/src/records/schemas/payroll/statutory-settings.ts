import { createSelectSchema } from "drizzle-orm/zod";
import { StatutorySettingsSchema } from "../../../db/schemas/payroll/statutory-settings";

export const SelectStatutorySettingsSchema = createSelectSchema(StatutorySettingsSchema);
