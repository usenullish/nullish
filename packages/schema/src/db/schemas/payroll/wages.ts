import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { currencyCodeReference } from "../core/currencies";
import { WageTypeRecurrencesSchema, wageTypeIdReference } from "./wage-types";
import { wageRecurrence } from "./recurrence";
import { employmentIdCascadeReference } from "./employments";
import { QUANTITY_DECIMALS } from "../../constants/invoices";

/**
 * Grundlohndaten: the recurring salary of an employment, e.g. the monthly salary or the child
 * allowance.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4.3 Grundlohndaten
 */
export const WagesSchema = PayrollSchema.table(
  "wages",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    wageTypeId: wageTypeIdReference(),
    startOn: date().notNull(),
    endOn: date(),
    recurrence: wageRecurrence().notNull(),
    // e.g. 1 (the monthly salary), 2 (the children of the child allowance) or 160 (the hours of work)
    quantity: numeric({ precision: 10, scale: QUANTITY_DECIMALS }).notNull(),
    // e.g. CHF 3,400 (the monthly salary), CHF 215 (per child) or CHF 35 (the hourly rate)
    unitPrice: currencyValue().notNull(),
    // The currency of the unit price, e.g. CHF.
    // Note: No exchange rate: a wage is valid over months, so the
    // rate is taken by each payslip at its own date
    currency: currencyCodeReference(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "wages",
    }),
    pg.index("wages_employment_idx").on(table.employmentId),
    pg.foreignKey({
      name: "wages_wage_type_recurrence_fkey",
      columns: [table.wageTypeId, table.recurrence],
      foreignColumns: [WageTypeRecurrencesSchema.wageTypeId, WageTypeRecurrencesSchema.recurrence],
    }),
    pg.check("wages_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check(
      "wages_one_time_single_day",
      sql`${table.recurrence} != 'one_time' OR (${table.endOn} IS NOT NULL AND ${table.endOn} = ${table.startOn})`,
    ),
    pg.check("wages_quantity_non_negative", sql`${table.quantity} >= 0`),
    pg.check("wages_unit_price_non_negative", sql`${table.unitPrice} >= 0`),
  ],
);
