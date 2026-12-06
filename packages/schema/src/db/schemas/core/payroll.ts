import { CoreSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { organizationPolicies } from "../_policies";
import { rounding } from "./rounding";
import { Rounding } from "../../constants/rounding";

export const PayrollSettingsSchema = CoreSchema.table(
  "payroll_settings",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    // The amounts of the payslips are rounded to it, in the smallest unit of the base currency of the
    // organization, e.g. five units for 5 Rappen (Swissdec ELM 6.0.1, Kap. 5.1.1 Rundung) or the unit
    // for the cent
    rounding: rounding().notNull().default(Rounding.FIVE_UNITS),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("payroll_settings_org_uidx").on(table.organizationId),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "payroll_settings",
    }),
  ],
);
