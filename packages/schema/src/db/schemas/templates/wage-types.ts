import { TemplatesSchema } from "./_schema";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { primaryKey } from "../_common";
import { readonlyPolicies } from "../_policies";
import { wageTypeContribution, wageTypeFields } from "../payroll/wage-types";
import { wageRecurrence } from "../payroll/recurrence";
import { systemWageTypePurpose } from "../payroll/wage-types-system";
import { LedgerAccountsTemplatesSchema } from "./ledger-accounts";

export const WageTypesTemplatesSchema = TemplatesSchema.table(
  "wage_types",
  {
    id: primaryKey(),
    ...wageTypeFields(),
    purpose: systemWageTypePurpose(),
    ...auditFields(),
  },
  (table) => [
    pg.uniqueIndex("wage_types_templates_code_uidx").on(table.code),
    pg
      .uniqueIndex("wage_types_templates_purpose_uidx")
      .on(table.purpose)
      .where(sql`${table.purpose} IS NOT NULL`),
    ...readonlyPolicies({ tableName: "wage_types_templates" }),
  ],
);

const wageTypeTemplateIdReference = () =>
  pg
    .uuid()
    .references(() => WageTypesTemplatesSchema.id)
    .notNull();

/**
 * When an organization is created, it gets its accounts from the account templates and its wage
 * types from the wage type templates. Each wage type needs one of those accounts. Pointing to the
 * account template, instead of just writing its code, makes sure that account exists: an account
 * template can't be deleted while a wage type still points to it.
 */
export const WageTypeLedgerAccountsTemplatesSchema = TemplatesSchema.table(
  "wage_type_ledger_accounts",
  {
    id: primaryKey(),
    wageTypeId: wageTypeTemplateIdReference(),
    ledgerAccountId: pg
      .uuid()
      .references(() => LedgerAccountsTemplatesSchema.id)
      .notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_ledger_accounts_templates_wage_type_ledger_account_uidx")
      .on(table.wageTypeId, table.ledgerAccountId),
    ...readonlyPolicies({ tableName: "wage_type_ledger_accounts_templates" }),
  ],
);

export const WageTypeContributionsTemplatesSchema = TemplatesSchema.table(
  "wage_type_contributions",
  {
    id: primaryKey(),
    wageTypeId: wageTypeTemplateIdReference(),
    contribution: wageTypeContribution().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_contributions_templates_wage_type_contribution_uidx")
      .on(table.wageTypeId, table.contribution),
    ...readonlyPolicies({ tableName: "wage_type_contributions_templates" }),
  ],
);

export const WageTypeRecurrencesTemplatesSchema = TemplatesSchema.table(
  "wage_type_recurrences",
  {
    id: primaryKey(),
    wageTypeId: wageTypeTemplateIdReference(),
    recurrence: wageRecurrence().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_recurrences_templates_wage_type_recurrence_uidx")
      .on(table.wageTypeId, table.recurrence),
    ...readonlyPolicies({ tableName: "wage_type_recurrences_templates" }),
  ],
);
