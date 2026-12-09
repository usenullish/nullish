import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";

/**
 * Arbeitszeitmodell (CompanyWorkingTime): the weekly hours of a full-time employment in the
 * organization, the base of the activity rate of the employments referencing it.
 *
 * Seeded by default with 42h a week.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 4.2.3 Arbeitszeitmodelle, Tabelle 4.12
 */
export const WorkingSchedulesSchema = PayrollSchema.table(
  "working_schedules",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    name: pg.text().notNull(),
    weeklyHours: numeric({ precision: 5, scale: 2 }).notNull(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "working_schedules",
    }),
    pg.index("working_schedules_organization_idx").on(table.organizationId),
    pg.check("working_schedules_weekly_hours_positive", sql`${table.weeklyHours} > 0`),
    // 168 hours in a week
    pg.check("working_schedules_weekly_hours_max", sql`${table.weeklyHours} <= 168`),
  ],
);

export const workingScheduleIdReference = () =>
  pg
    .uuid()
    .references(() => WorkingSchedulesSchema.id)
    .notNull();
