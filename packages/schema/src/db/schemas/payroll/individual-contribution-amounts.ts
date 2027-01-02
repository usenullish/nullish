import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { currencyCodeReference } from "../core/currencies";
import { employmentIdCascadeReference } from "./employments";
import { contributionPayer } from "./contributions";
import { ContributionPeriodicity, IndividualContribution } from "../../constants/contributions";
import { CheckConstraint } from "../../constants/constraints";

export const individualContribution = PayrollSchema.enum(
  "individual_contribution",
  IndividualContribution,
);

export const contributionPeriodicity = PayrollSchema.enum(
  "contribution_periodicity",
  ContributionPeriodicity,
);

/**
 * The contribution amounts of an employment, set per person rather than as a rate, e.g. the BVG
 * contributions of the employee and of the employer, as the pension fund calculates them.
 *
 * A new amount starts after the previous one ended, which stays for the payslips already calculated.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.6.6 Berechnungsgrundlagen
 * im BVG
 */
export const IndividualContributionAmountsSchema = PayrollSchema.table(
  "individual_contribution_amounts",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    contribution: individualContribution().notNull(),
    // The code of the contract with the pension fund, e.g. "BVG1", or NULL without code
    // (see organization_contribution_rates.code)
    code: pg.text(),
    // TODO: extract _temporal e.g. validityFields() for startOn and endOn used in various table
    startOn: date().notNull(),
    endOn: date(),
    payer: contributionPayer().notNull(),
    // e.g. CHF 250 a month or CHF 3,000 a year
    amount: currencyValue().notNull(),
    periodicity: contributionPeriodicity().notNull(),
    // The currency of the amount, e.g. CHF.
    // Note: No exchange rate: an amount is valid over months, so the
    // rate is taken by each payslip at its own date
    currency: currencyCodeReference(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "individual_contribution_amounts",
    }),
    pg.index("individual_contribution_amounts_employment_idx").on(table.employmentId),
    pg.check(
      CheckConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_END_AFTER_START,
      sql`${table.endOn} >= ${table.startOn}`,
    ),
    pg.check(
      CheckConstraint.INDIVIDUAL_CONTRIBUTION_AMOUNTS_AMOUNT_NON_NEGATIVE,
      sql`${table.amount} >= 0`,
    ),
  ],
);

export const individualContributionAmountIdReference = () =>
  pg
    .uuid()
    .references(() => IndividualContributionAmountsSchema.id)
    .notNull();
