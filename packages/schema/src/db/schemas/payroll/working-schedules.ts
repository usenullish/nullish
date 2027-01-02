import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { CheckConstraint } from "../../constants/constraints";

/**
 * Arbeitszeitmodell (CompanyWorkingTime): the weekly hours of a full-time employment in the
 * organization, the base of the activity rate of the positions referencing it.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 4.2.3 Arbeitszeitmodelle, Tabelle 4.12
 */
export const WorkingSchedulesSchema = PayrollSchema.table(
  "working_schedules",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    weeklyHours: numeric({ precision: 5, scale: 2 }).notNull(),
    description: pg.text(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "working_schedules",
    }),
    pg.index("working_schedules_organization_idx").on(table.organizationId),
    pg.check(
      CheckConstraint.WORKING_SCHEDULES_WEEKLY_HOURS_POSITIVE,
      sql`${table.weeklyHours} > 0`,
    ),
    // 168 hours in a week
    pg.check(CheckConstraint.WORKING_SCHEDULES_WEEKLY_HOURS_MAX, sql`${table.weeklyHours} <= 168`),
  ],
);

export const workingScheduleIdReference = () =>
  pg
    .uuid()
    .references(() => WorkingSchedulesSchema.id)
    .notNull();
