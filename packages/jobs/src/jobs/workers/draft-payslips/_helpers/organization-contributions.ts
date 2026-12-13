import {
  DbSchema,
  ORGANIZATION_CONTRIBUTION_BASES,
  OrganizationContribution,
} from "@usenullish/nullish-schema/db";
import { and, eq, or } from "drizzle-orm";

const organizationContributionRatesTable =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const wageTypeContributionsTable = DbSchema.Payroll.WageTypes.WageTypeContributionsSchema;
const statutoryContributionRatesTable =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const bases = Object.values(OrganizationContribution).map(
  (contribution) => [contribution, ORGANIZATION_CONTRIBUTION_BASES[contribution]] as const,
);

// Matches the rate of an organization contribution with the wage types it is charged on,
// e.g. a KTG rate with the wage types subject to the KTG
export const isOrganizationContributionWageType = () =>
  or(
    ...bases.flatMap(([contribution, source]) =>
      "wageType" in source
        ? [
            and(
              eq(organizationContributionRatesTable.contribution, contribution),
              eq(wageTypeContributionsTable.contribution, source.wageType),
            ),
          ]
        : [],
    ),
  );

// Matches the rate of an organization contribution with the statutory contribution whose base it is
// charged on, e.g. a FAK rate with the AHV/IV/EO
export const isOrganizationContributionStatutoryBase = () =>
  or(
    ...bases.flatMap(([contribution, source]) =>
      "statutory" in source
        ? [
            and(
              eq(organizationContributionRatesTable.contribution, contribution),
              eq(statutoryContributionRatesTable.contribution, source.statutory),
            ),
          ]
        : [],
    ),
  );
