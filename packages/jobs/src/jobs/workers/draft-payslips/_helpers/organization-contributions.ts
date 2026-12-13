import {
  DbSchema,
  ORGANIZATION_CONTRIBUTION_WAGE_TYPES,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { and, eq, or } from "drizzle-orm";

const organizationContributionRatesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;

// Matches the rate of an organization contribution with the wage types it is charged on,
// e.g. a FAK rate with the wage types subject to the AHV
export const isOrganizationContributionWageType = () =>
  or(
    ...Object.values(OrganizationContribution).map((contribution) =>
      and(
        eq(organizationContributionRatesTable.contribution, contribution),
        eq(
          wageTypeContributionsTable.contribution,
          ORGANIZATION_CONTRIBUTION_WAGE_TYPES[contribution],
        ),
      ),
    ),
  );
