import { BillingSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { accountIdReferenceOptional } from "../ledger/accounts";
import { clientIdCascadeReference } from "./clients";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { billingChecks, billingFields } from "../_billing";
import { CheckConstraint, UniqueConstraint } from "../../constants/constraints";

export const ClientBillingSettingsSchema = BillingSchema.table(
  "client_billing_settings",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    clientId: clientIdCascadeReference(),
    // billing_settings requires paymentTermDays and has 30 days default
    paymentTermDays: pg.integer(),
    ...billingFields(),
    // system account use purpose but, here the list is given since we copy the
    // value over to initialize invoices
    incomeAccountId: accountIdReferenceOptional(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex(UniqueConstraint.CLIENT_BILLING_SETTINGS_CLIENT_UIDX).on(table.clientId),
    ...billingChecks({
      column: table.paymentTermDays,
      constraint: CheckConstraint.CLIENT_BILLING_SETTINGS_PAYMENT_TERM_DAYS_NON_NEGATIVE,
    }),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "client_billing_settings",
    }),
  ],
);
