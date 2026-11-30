import { BillingSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import { accountIdReference } from "../ledger/accounts";
import { systemAccountPurpose } from "../ledger/accounts-system";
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
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "profiles",
    }),
    pg.check("profiles_name_not_blank", sql`btrim(${table.name}) <> ''`),
  ],
);

const profileIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => ProfilesSchema.id, { onDelete: "cascade" })
    .notNull();

export const ProfileSettingsSchema = BillingSchema.table(
  "profile_settings",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    profileId: profileIdCascadeReference(),
    // billing_settings requires paymentTermDays and has 30 days default
    paymentTermDays: pg.integer(),
    ...billingFields(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("profile_settings_profile_uidx").on(table.profileId),
    ...billingChecks({
      column: table.paymentTermDays,
      tableName: "profile_settings",
    }),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "profile_settings",
    }),
  ],
);

export const ProfileAccountsSchema = BillingSchema.table(
  "profile_accounts",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    profileId: profileIdCascadeReference(),
    accountId: accountIdReference(),
    // We only accept a subset through a check (see below)
    purpose: systemAccountPurpose().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("profile_accounts_profile_purpose_uidx").on(table.profileId, table.purpose),
    pg.check("profile_accounts_purpose_default_income", sql`${table.purpose} = 'default_income'`),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "profile_accounts",
    }),
  ],
);
