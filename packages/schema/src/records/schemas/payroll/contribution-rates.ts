import { createInsertSchema, createSelectSchema, createUpdateSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { StatutoryContributionRatesSchema } from "../../../db/schemas/payroll/statutory-contribution-rates";
import { OrganizationContributionRatesSchema } from "../../../db/schemas/payroll/organization-contribution-rates";
import {
  ContributionPayer,
  LegalSex,
  OrganizationContribution,
  StatutoryContribution,
} from "../../../db";
import {
  INSERT_OMIT_FIELDS,
  ORGANIZATION_ID_OMIT_FIELD,
  UPDATE_OMIT_FIELDS,
  UPDATE_REQUIRED_FIELDS,
} from "../../../primitives";

// Drizzle does not correctly infer the enum
const refineStatutoryContributionRatesEnums = {
  contribution: z.enum(StatutoryContribution),
  payer: z.enum(ContributionPayer),
};

const refineOrganizationContributionRatesEnums = {
  contribution: z.enum(OrganizationContribution),
  payer: z.enum(ContributionPayer),
  legalSex: z.enum(LegalSex).nullable(),
};

export const SelectStatutoryContributionRatesSchema = createSelectSchema(
  StatutoryContributionRatesSchema,
  refineStatutoryContributionRatesEnums,
);

export const SelectOrganizationContributionRatesSchema = createSelectSchema(
  OrganizationContributionRatesSchema,
  refineOrganizationContributionRatesEnums,
);

export const InsertOrganizationContributionRatesSchema = createInsertSchema(
  OrganizationContributionRatesSchema,
  {
    ...refineOrganizationContributionRatesEnums,
    legalSex: refineOrganizationContributionRatesEnums.legalSex.optional(),
  },
).omit({
  ...ORGANIZATION_ID_OMIT_FIELD,
  ...INSERT_OMIT_FIELDS,
});

export const UpdateOrganizationContributionRatesSchema = createUpdateSchema(
  OrganizationContributionRatesSchema,
  refineOrganizationContributionRatesEnums,
)
  .omit({
    ...ORGANIZATION_ID_OMIT_FIELD,
    ...UPDATE_OMIT_FIELDS,
  })
  .partial()
  .required(UPDATE_REQUIRED_FIELDS);
