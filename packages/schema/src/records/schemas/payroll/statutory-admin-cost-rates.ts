import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { StatutoryAdminCostRatesSchema } from "../../../db/schemas/payroll/statutory-admin-cost-rates";
import { ContributionAdminPayer, StatutoryAdminCostContribution } from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineStatutoryAdminCostRatesEnums = {
  contribution: z.enum(StatutoryAdminCostContribution),
  payer: z.enum(ContributionAdminPayer),
};

export const SelectStatutoryAdminCostRatesSchema = createSelectSchema(
  StatutoryAdminCostRatesSchema,
  refineStatutoryAdminCostRatesEnums,
);

export const InsertStatutoryAdminCostRatesSchema = createInsertSchema(
  StatutoryAdminCostRatesSchema,
  refineStatutoryAdminCostRatesEnums,
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});

export const UpdateStatutoryAdminCostRatesSchema = createUpdateSchema(
  StatutoryAdminCostRatesSchema,
  refineStatutoryAdminCostRatesEnums,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
