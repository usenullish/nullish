import { createInsertSchema, createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { EmploymentContributionsSchema } from "../../../db/schemas/payroll/employment-contributions";
import { OrganizationContribution } from "../../../db";
import { INSERT_OMIT_FIELDS, ORGANIZATION_ID_OMIT_FIELD } from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineEmploymentContributionsEnums = {
  contribution: z.enum(OrganizationContribution),
};

export const SelectEmploymentContributionsSchema = createSelectSchema(
  EmploymentContributionsSchema,
  refineEmploymentContributionsEnums,
);

export const InsertEmploymentContributionsSchema = createInsertSchema(
  EmploymentContributionsSchema,
  refineEmploymentContributionsEnums,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
  employmentId: true,
});
