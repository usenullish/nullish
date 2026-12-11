import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { readonlyPolicies } from "../_policies";
import { date } from "../_temporal";
import { legalSex } from "./employees";

/**
 * The ages set by law that decide the contributions of the employees, per legal sex, the same for
 * every organization and provided by nullish (through an SQL seed). A change of the law is a new row
 * starting on the day it applies, entered in advance.
 *
 * A row applies to the people who reach its age in whole years during its dates, e.g. the AHV
 * reference age of the women born in 1962, who turn 64 in 2026, is 64 years and 6 months. When two
 * rows apply, the earlier age reached counts, e.g. a woman born in 1963 retires at 64 years and 9
 * months (2027), not at 65 (2028).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
 */
export const StatutoryAgesSchema = PayrollSchema.table(
  "statutory_ages",
  {
    id: primaryKey(),
    legalSex: legalSex().notNull(),
    startOn: date().notNull(),
    endOn: date(),
    // The ages are in months, since a reform can change them by months, e.g. 780 for 65 years or 774
    // for 64 years and 6 months.
    // The age from which the employees owe contributions, e.g. 204 (17 years) for the AHV, owed from
    // the 1st of January after it, or 0 when owed whatever the age
    contributionStartAgeMonths: pg.integer().notNull(),
    // The age from which the employees are retirees, e.g. 780 (65 years) for the AHV reference age
    retirementAgeMonths: pg.integer().notNull(),
  },
  (table) => [
    ...readonlyPolicies({ tableName: "statutory_ages" }),
    pg.check("statutory_ages_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
    pg.check(
      "statutory_ages_contribution_start_below_retirement",
      sql`${table.contributionStartAgeMonths} >= 0 AND ${table.contributionStartAgeMonths} < ${table.retirementAgeMonths}`,
    ),
  ],
);
