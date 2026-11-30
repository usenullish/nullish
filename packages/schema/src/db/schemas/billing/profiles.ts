import { BillingSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { accountIdReferenceOptional } from "../ledger/accounts";
import { clientIdCascadeReference } from "./clients";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { billingChecks, billingFields } from "../_billing";

export const ProfilesSchema = BillingSchema.table(
  "profiles",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    clientId: clientIdCascadeReference(),
    name: pg.text().notNull(),
    accountId: accountIdReferenceOptional(),
    // billing_settings requires paymentTermDays and has 30 days default
    paymentTermDays: pg.integer(),
    ...billingFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "profiles",
    }),
    ...billingChecks({
      column: table.paymentTermDays,
      tableName: "profiles",
    }),
    pg.check("profiles_name_not_blank", sql`btrim(${table.name}) <> ''`),
  ],
);
