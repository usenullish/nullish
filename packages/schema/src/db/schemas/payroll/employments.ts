import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { WorkingTime } from "../../constants/employees";
import { employeeIdCascadeReference } from "./employees";

export const workingTime = PayrollSchema.enum("working_time", WorkingTime);

/**
 * Arbeitsverhältnis (Work): Eintritt, Austritt and Arbeitszeit.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4 Arbeitsverhältnis (Work), Tabelle 7.4
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4.1 Arbeitszeit, Tabelle 7.5
 */
export const EmploymentsSchema = PayrollSchema.table(
  "employments",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employeeId: employeeIdCascadeReference(),
    startOn: date().notNull(),
    endOn: date(),
    workingTime: workingTime().notNull(),
    weeklyHours: numeric({ precision: 5, scale: 2 }),
    // There is no upper bound specified in Swissdec ELM, therefore no check on max 100.00%
    activityRate: numeric({ precision: 5, scale: 2 }),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "employments",
    }),
    pg.index("employments_employee_idx").on(table.employeeId),
    pg.check("employments_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check(
      "employments_weekly_hours_if_steady",
      sql`(${table.workingTime} = 'steady') = (${table.weeklyHours} IS NOT NULL)`,
    ),
    pg.check(
      "employments_activity_rate_if_steady",
      sql`(${table.workingTime} = 'steady') = (${table.activityRate} IS NOT NULL)`,
    ),
    pg.check("employments_weekly_hours_positive", sql`${table.weeklyHours} > 0`),
    // 168 hours in a week
    pg.check("employments_weekly_hours_max", sql`${table.weeklyHours} <= 168`),
    pg.check("employments_activity_rate_positive", sql`${table.activityRate} > 0`),
  ],
);

export const employmentIdReference = () =>
  pg
    .uuid()
    .references(() => EmploymentsSchema.id)
    .notNull();

export const employmentIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => EmploymentsSchema.id, { onDelete: "cascade" })
    .notNull();
