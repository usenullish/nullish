import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { contributionAdminPayerFields, contributionRateFields } from "./contributions";
import { StatutoryAdminCostContribution } from "../../constants/contributions";
import { CheckConstraint } from "../../constants/constraints";

export const statutoryAdminCostContribution = PayrollSchema.enum(
  "statutory_admin_cost_contribution",
  StatutoryAdminCostContribution,
);

/**
 * The rates the fund of an organization charges for its administration on a statutory
 * contribution, e.g. the AHV admin costs of 2.55 % of the AHV/IV/EO contributions, employee and
 * employer together, for every payslip with that contribution. In Switzerland, the employer pays them.
 *
 * In other words, the AHV/IV/EO admin costs (Verwaltungskosten).
 *
 * A new rate starts after the previous one ended, which stays for the payslips already calculated.
 */
export const StatutoryAdminCostRatesSchema = PayrollSchema.table(
  "statutory_admin_cost_rates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    contribution: statutoryAdminCostContribution().notNull(),
    startOn: date().notNull(),
    endOn: date(),
    ...contributionAdminPayerFields(),
    ...contributionRateFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "statutory_admin_cost_rates",
    }),
    pg.check(
      CheckConstraint.STATUTORY_ADMIN_COST_RATES_END_AFTER_START,
      sql`${table.endOn} >= ${table.startOn}`,
    ),
    pg.check(CheckConstraint.STATUTORY_ADMIN_COST_RATES_RATE_NON_NEGATIVE, sql`${table.rate} >= 0`),
  ],
);

export const statutoryAdminCostRateIdReference = () =>
  pg
    .uuid()
    .references(() => StatutoryAdminCostRatesSchema.id)
    .notNull();
