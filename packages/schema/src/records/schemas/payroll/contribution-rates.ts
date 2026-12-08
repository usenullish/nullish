import { createSelectSchema } from "drizzle-orm/zod";
import * as z from "zod";
import { StatutoryContributionRatesSchema } from "../../../db/schemas/payroll/statutory-contribution-rates";
import { OrganizationContributionRatesSchema } from "../../../db/schemas/payroll/organization-contribution-rates";
import {
  ContributionPayer,
  LegalSex,
  OrganizationContribution,
  StatutoryContribution,
} from "../../../db";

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
