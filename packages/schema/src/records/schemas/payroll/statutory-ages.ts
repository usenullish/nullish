import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { StatutoryAgesSchema } from "../../../db/schemas/payroll/statutory-ages";
import { LegalSex } from "../../../db";

// Drizzle does not correctly infer the enum
const refineStatutoryAgesEnums = {
  legalSex: z.enum(LegalSex),
};

export const SelectStatutoryAgesSchema = createSelectSchema(
  StatutoryAgesSchema,
  refineStatutoryAgesEnums,
);
