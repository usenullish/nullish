import { CoreSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "./organizations";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { organizationPolicies } from "../_policies";
import { billingChecks, billingFields } from "../_billing";
import { CheckConstraint, UniqueConstraint } from "../../constants/constraints";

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
    pg.uniqueIndex(UniqueConstraint.BILLING_SETTINGS_ORG_UIDX).on(table.organizationId),
    ...billingChecks({
      column: table.paymentTermDays,
      constraint: CheckConstraint.BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE,
    }),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "billing_settings",
    }),
  ],
);
