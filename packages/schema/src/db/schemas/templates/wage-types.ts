import { TemplatesSchema } from "./_schema";
import { auditFields } from "../_audit";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { primaryKey } from "../_common";
import { readonlyPolicies } from "../_policies";
import { wageTypeContribution, wageTypeFields } from "../payroll/wage-types";
import { systemWageTypePurpose } from "../payroll/wage-types-system";

export const WageTypesTemplatesSchema = TemplatesSchema.table(
  "wage_types",
  {
    id: primaryKey(),
    ...wageTypeFields(),
    purpose: systemWageTypePurpose(),
    accountCode: pg.text().notNull(),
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

export const WageTypeContributionsTemplatesSchema = TemplatesSchema.table(
  "wage_type_contributions",
  {
    id: primaryKey(),
    code: pg.text().notNull(),
    contribution: wageTypeContribution().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_contributions_templates_code_contribution_uidx")
      .on(table.code, table.contribution),
    ...readonlyPolicies({ tableName: "wage_type_contributions_templates" }),
  ],
);
