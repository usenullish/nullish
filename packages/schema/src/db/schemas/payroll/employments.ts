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
import { workingScheduleIdReference } from "./working-schedules";
import { CheckConstraint } from "../../constants/constraints";

export const workingTime = PayrollSchema.enum("working_time", WorkingTime);

/**
 * Arbeitsverhältnis (Work): Eintritt and Austritt. Its working time is in its positions.
 *
 * In other words: when the employee join the organization and leave.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4 Arbeitsverhältnis (Work), Tabelle 7.4
 */
export const EmploymentsSchema = PayrollSchema.table(
  "employments",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employeeId: employeeIdCascadeReference(),
    startOn: date().notNull(),
    endOn: date(),
    // Exempt from the statutory contributions despite the age, e.g. posted from abroad and insured
    // there (Swissdec ELM 6.0.1, Kap. 7.5 Versicherungscodes and 8.1.4 AHV-/ALV-freie Personen)
    //
    // Note: likely an exception to the model of architecture but, did not find any better one that does not have tradeoffs
    // In other words, it uses a flag instead of rows, because unlike the other contributions, the exemption holds for the whole
    // employment, and a table with dates would just add rules for no gain.
    statutoryContributionsExempt: pg.boolean().notNull().default(false),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "employments",
    }),
    pg.index("employments_employee_idx").on(table.employeeId),
    pg.check(CheckConstraint.EMPLOYMENTS_END_AFTER_START, sql`${table.endOn} >= ${table.startOn}`),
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

/**
 * The working time of an employment over a period: regular or irregular, its working schedule and
 * its activity rate. A change, e.g. becoming Kader, is a new position of the same employment.
 *
 * In other words, the position of the employee across time. For example starts as a
 * junior developer but years later they become the CTO of the company with more hours
 * to achieve every week.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4.1 Arbeitszeit, Tabelle 7.5
 */
export const PositionsSchema = PayrollSchema.table(
  "positions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    startOn: date().notNull(),
    endOn: date(),
    workingTime: workingTime().notNull(),
    // Mandatory even for WorkingTime.UNSTEADY because
    workingScheduleId: workingScheduleIdReference(),
    // There is no upper bound specified in Swissdec ELM, therefore no check on max 100.00%
    activityRate: numeric({ precision: 5, scale: 2 }),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "positions",
    }),
    pg.index("positions_employment_idx").on(table.employmentId),
    pg.index("positions_working_schedule_idx").on(table.workingScheduleId),
    pg.check(CheckConstraint.POSITIONS_END_AFTER_START, sql`${table.endOn} >= ${table.startOn}`),
    pg.check(
      CheckConstraint.POSITIONS_ACTIVITY_RATE_IF_STEADY,
      sql`(${table.workingTime} = 'steady') = (${table.activityRate} IS NOT NULL)`,
    ),
    pg.check(CheckConstraint.POSITIONS_ACTIVITY_RATE_POSITIVE, sql`${table.activityRate} > 0`),
  ],
);

export const positionIdReference = () =>
  pg
    .uuid()
    .references(() => PositionsSchema.id)
    .notNull();
