import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { statutoryContribution } from "./statutory-contribution-rates";
import { contributionRateFields } from "./contributions";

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
    contribution: statutoryContribution().notNull(),
    startOn: date().notNull(),
    endOn: date(),
    ...contributionRateFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "statutory_admin_cost_rates",
    }),
    pg.check("statutory_admin_cost_rates_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check("statutory_admin_cost_rates_rate_non_negative", sql`${table.rate} >= 0`),
  ],
);

export const statutoryAdminCostRateIdReference = () =>
  pg
    .uuid()
    .references(() => StatutoryAdminCostRatesSchema.id)
    .notNull();
