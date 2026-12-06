import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { legalSex } from "./employees";
import {
  CONTRIBUTION_RATE_DECIMALS,
  Contribution,
  ContributionPayer,
} from "../../constants/contributions";

export const contribution = PayrollSchema.enum("contribution", Contribution);

export const contributionPayer = PayrollSchema.enum("contribution_payer", ContributionPayer);

export const contributionRateFields = () => ({
  payer: contributionPayer().notNull(),
  rate: numeric({ precision: 6, scale: CONTRIBUTION_RATE_DECIMALS }).notNull(),
});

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
export const ContributionRatesSchema = PayrollSchema.table(
  "contribution_rates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    contribution: contribution().notNull(),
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
    ...contributionRateFields(),
    // The range of the salary insured, e.g. up to CHF 300,000 for the sickness insurance
    annualMinSalary: currencyValue(),
    annualMaxSalary: currencyValue(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "contribution_rates",
    }),
    pg.check("contribution_rates_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check("contribution_rates_rate_non_negative", sql`${table.rate} >= 0`),
    pg.check(
      "contribution_rates_annual_min_salary_non_negative",
      sql`${table.annualMinSalary} >= 0`,
    ),
    pg.check(
      "contribution_rates_annual_max_salary_above_min",
      sql`${table.annualMaxSalary} > COALESCE(${table.annualMinSalary}, 0)`,
    ),
  ],
);

export const contributionRateIdReference = () =>
  pg
    .uuid()
    .references(() => ContributionRatesSchema.id)
    .notNull();
