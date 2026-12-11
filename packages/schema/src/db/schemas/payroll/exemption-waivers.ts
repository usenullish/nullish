import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { employmentIdCascadeReference } from "./employments";

/**
 * The years a working retiree gives up the exemption of their social security contributions, e.g.
 * the CHF 1,400 a month of the AHV, so that their contributions still raise their pension. The
 * choice holds for a whole calendar year and is told to the employer, one row per employment and
 * year waived.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
 * (AHV-Freibetrag, WaiveOfPensionDeduct)
 */
export const ExemptionWaiversSchema = PayrollSchema.table(
  "exemption_waivers",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    year: pg.integer().notNull(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "exemption_waivers",
    }),
    pg.unique("exemption_waivers_unique").on(table.employmentId, table.year),
  ],
);
