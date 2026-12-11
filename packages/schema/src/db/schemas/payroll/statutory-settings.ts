import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { readonlyPolicies } from "../_policies";
import { date } from "../_temporal";

/**
 * The values set by law that apply to the employees rather than to one contribution, the same for
 * every organization and provided by nullish (through an SQL seed). A change of the law is a new
 * row starting on the day it applies, entered in advance.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
 */
export const StatutorySettingsSchema = PayrollSchema.table(
  "statutory_settings",
  {
    id: primaryKey(),
    startOn: date().notNull(),
    endOn: date(),
    // The age, in years, from which the employees are retirees, e.g. 65 for the AHV reference age
    retirementAge: pg.integer().notNull(),
    // The age, in years, from which the employees owe contributions, e.g. 17 for the AHV, owed from
    // the 1st of January after the 17th birthday, or NULL when owed whatever the age
    contributionStartAge: pg.integer(),
  },
  (table) => [
    ...readonlyPolicies({ tableName: "statutory_settings" }),
    pg.check("statutory_settings_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check("statutory_settings_retirement_age_positive", sql`${table.retirementAge} > 0`),
    pg.check(
      "statutory_settings_contribution_start_age_below_retirement",
      sql`${table.contributionStartAge} >= 0 AND ${table.contributionStartAge} < ${table.retirementAge}`,
    ),
  ],
);
