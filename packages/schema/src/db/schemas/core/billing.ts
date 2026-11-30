import { CoreSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { organizationPolicies } from "../_policies";
import { billingChecks, billingFields } from "../_billing";

export const BillingSettingsSchema = CoreSchema.table(
  "billing_settings",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    paymentTermDays: pg.integer().notNull().default(30),
    ...billingFields(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("billing_settings_org_uidx").on(table.organizationId),
    ...billingChecks({
      column: table.paymentTermDays,
      tableName: "billing_settings",
    }),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "billing_settings",
    }),
  ],
);
