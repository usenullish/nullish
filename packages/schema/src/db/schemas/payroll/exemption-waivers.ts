import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { employmentIdCascadeReference } from "./employments";
import { ExemptionWaiverType } from "../../constants/contributions";
import { CheckConstraint } from "../../constants/constraints";

export const exemptionWaiverType = PayrollSchema.enum("exemption_waiver_type", ExemptionWaiverType);

/**
 * An employee gives up an exemption of their social security contributions, so that their
 * contributions still raise their pension:
 * - a working retiree, the retiree exemption, e.g. the CHF 1,400 a month of the AHV. The choice
 *   carries over to the following years until it is revoked, which ends it.
 * - a small salary, e.g. up to CHF 2,500 a year per employer, only owed on request. Also used by the
 *   employers that owe the contributions on every salary, e.g. dance and theatre producers,
 *   orchestras, media, design companies or museums (AHV/IV Merkblatt 2.04).
 *
 * The choice holds for whole calendar years, from its start year.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-/ALV-Beitragspflicht
 * (AHV-Freibetrag, WaiveOfPensionDeduct) and Kap. 8.1.4 AHV-/ALV-freie Personen
 */
export const ExemptionWaiversSchema = PayrollSchema.table(
  "exemption_waivers",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employmentId: employmentIdCascadeReference(),
    type: exemptionWaiverType().notNull(),
    startYear: pg.integer().notNull(),
    endYear: pg.integer(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "exemption_waivers",
    }),
    pg.check(
      CheckConstraint.EXEMPTION_WAIVERS_END_AFTER_START,
      sql`${table.endYear} >= ${table.startYear}`,
    ),
  ],
);
