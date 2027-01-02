import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { legalSex } from "./employees";
import { OrganizationContribution } from "../../constants/contributions";
import { contributionPayerFields, contributionRateFields } from "./contributions";
import { CheckConstraint } from "../../constants/constraints";

export const organizationContribution = PayrollSchema.enum(
  "organization_contribution",
  OrganizationContribution,
);

/**
 * The rates of the contracts of an organization with its fund and insurers,
 * e.g. the FAK, the accident insurance, with its maximum salary of CHF 148,200, or
 * the sickness insurance per code and legal sex.
 *
 * A new rate starts after the previous one ended, which stays for the payslips already calculated.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.3.1 UVG-Beiträge und
 * -Ansätze and Kap. 8.5.1 KTG Versicherungslösungen
 */
export const OrganizationContributionRatesSchema = PayrollSchema.table(
  "organization_contribution_rates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    contribution: organizationContribution().notNull(),
    // The code of the contract with the fund or the insurer (UVG-Code, KTG-Code), e.g. "A1".
    // Optional because it's only needed to tell two contracts of the same contribution apart,
    // e.g. the sickness insurance "A1" for the staff and "B1" for the management.
    //
    // An organization potentially transmitting its salaries with ELM in the future needs it for every contract,
    // which its export checks. So, we would likely need to have an exception for this and
    // assert the rule at the application level rather than db.
    code: pg.text(),
    // The legal sex the rate applies to, e.g. the sickness insurance has a rate for men and one for
    // women, or NULL when it applies to everyone
    legalSex: legalSex(),
    startOn: date().notNull(),
    endOn: date(),
    ...contributionPayerFields(),
    ...contributionRateFields(),
    // The range of the salary insured, e.g. up to CHF 300,000 for the sickness insurance
    annualMinSalary: currencyValue(),
    annualMaxSalary: currencyValue(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "organization_contribution_rates",
    }),
    pg.check(
      CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_END_AFTER_START,
      sql`${table.endOn} >= ${table.startOn}`,
    ),
    pg.check(
      CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_RATE_NON_NEGATIVE,
      sql`${table.rate} >= 0`,
    ),
    pg.check(
      CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MIN_SALARY_NON_NEGATIVE,
      sql`${table.annualMinSalary} >= 0`,
    ),
    pg.check(
      CheckConstraint.ORGANIZATION_CONTRIBUTION_RATES_ANNUAL_MAX_SALARY_ABOVE_MIN,
      sql`${table.annualMaxSalary} > COALESCE(${table.annualMinSalary}, 0)`,
    ),
  ],
);

export const organizationContributionRateIdReference = () =>
  pg
    .uuid()
    .references(() => OrganizationContributionRatesSchema.id)
    .notNull();
