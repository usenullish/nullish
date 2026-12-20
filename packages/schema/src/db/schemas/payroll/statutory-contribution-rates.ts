import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { readonlyPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { currencyCodeReference } from "../core/currencies";
import { contributionPayerFields, contributionRateFields } from "./contributions";
import { StatutoryContribution } from "../../constants/contributions";

export const statutoryContribution = PayrollSchema.enum(
  "statutory_contribution",
  StatutoryContribution,
);

/**
 * The rates set by law ("statutory"), the same for every organization, e.g. AHV/IV/EO 5.3 % paid by
 * both the employee and the employer.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1 AHV/ALV
 */
export const StatutoryContributionRatesSchema = PayrollSchema.table(
  "statutory_contribution_rates",
  {
    id: primaryKey(),
    contribution: statutoryContribution().notNull(),
    startOn: date().notNull(),
    endOn: date(),
    ...contributionPayerFields(),
    ...contributionRateFields(),
    // e.g. CHF 148,200 for the ALV (ALV-Höchstlohn, Swissdec ELM 6.0.1, Kap. 8.1, printed p. 78)
    annualMaxSalary: currencyValue(),
    // The part of the salary of a retiree not subject to the contribution, e.g. CHF 16,800 a year for
    // the AHV (AHV-Freibetrag, Swissdec ELM 6.0.1, Kap. 8.1.1, printed p. 77)
    retireeAnnualExemption: currencyValue(),
    // The salary per employer and calendar year up to which the contribution is only owed when the
    // employee asks for it, e.g. CHF 2,500 for the AHV and the ALV (Geringfügiger Lohn, Swissdec ELM
    // 6.0.1, Kap. 8.1.4)
    smallSalaryAnnualLimit: currencyValue(),
    // Make the currency of above limitation explicit.
    // Required because an organization can operate in another currency.
    currency: currencyCodeReference(),
  },
  (table) => [
    ...readonlyPolicies({ tableName: "statutory_contribution_rates" }),
    pg.check(
      "statutory_contribution_rates_end_after_start",
      sql`${table.endOn} >= ${table.startOn}`,
    ),
    pg.check("statutory_contribution_rates_rate_non_negative", sql`${table.rate} >= 0`),
    pg.check(
      "statutory_contribution_rates_annual_max_salary_positive",
      sql`${table.annualMaxSalary} > 0`,
    ),
    pg.check(
      "statutory_contribution_rates_retiree_annual_exemption_positive",
      sql`${table.retireeAnnualExemption} > 0`,
    ),
    pg.check(
      "statutory_contribution_rates_small_salary_annual_limit_positive",
      sql`${table.smallSalaryAnnualLimit} > 0`,
    ),
  ],
);

export const statutoryContributionRateIdReference = () =>
  pg
    .uuid()
    .references(() => StatutoryContributionRatesSchema.id)
    .notNull();
