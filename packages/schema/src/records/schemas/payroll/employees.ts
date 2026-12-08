import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { NotEmptyStringSchema } from "@usenullish/nullish-common";
import { EmployeesSchema } from "../../../db/schemas/payroll/employees";
import { CivilStatus, LegalSex, ResidenceCategory } from "../../../db";

// Drizzle does not correctly infer the enum
const refineEmployeesEnums = {
  legalSex: z.enum(LegalSex),
  civilStatus: z.enum(CivilStatus),
  residenceCategory: z.enum(ResidenceCategory).nullable(),
};

export const SelectEmployeesSchema = createSelectSchema(EmployeesSchema, refineEmployeesEnums);

export const FilterEmployeesSchema = z.strictObject({
  search: NotEmptyStringSchema.optional(),
});
