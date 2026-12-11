import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { employmentIdCascadeReference } from "./employments";

/**
 * A working retiree gives up the exemption of their social security contributions, e.g. the CHF
 * 1,400 a month of the AHV, so that their contributions still raise their pension. The choice holds
 * for whole calendar years, from its start year, and carries over to the following years until it
 * is revoked, which ends it.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
 * (AHV-Freibetrag, WaiveOfPensionDeduct)
 */
export const ExemptionWaiversSchema = PayrollSchema.table(
  "exemption_waivers",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    startYear: pg.integer().notNull(),
    endYear: pg.integer(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "exemption_waivers",
    }),
    pg.check("exemption_waivers_end_after_start", sql`${table.endYear} >= ${table.startYear}`),
  ],
);
