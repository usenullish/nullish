import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { accountIdReference } from "../ledger/accounts";
import {
  SalaryCertificateBox,
  WageTypeContribution,
  WageTypeKind,
} from "../../constants/wage-types";
import { wageRecurrence } from "./recurrence";
import { UniqueConstraint } from "../../constants/constraints";

export const wageTypeKind = PayrollSchema.enum("wage_type_kind", WageTypeKind);

export const salaryCertificateBox = PayrollSchema.enum(
  "salary_certificate_box",
  SalaryCertificateBox,
);

export const wageTypeFields = () => ({
  code: pg.text().notNull(),
  kind: wageTypeKind().notNull(),
  // Whether the wage type counts in the gross salary ("Bruttolohn")
  inGrossSalary: pg.boolean().notNull().default(false),
  salaryCertificateBox: salaryCertificateBox(),
});

/**
 * Lohnarten: each says how a part of the salary is booked, which insurances and taxes it counts
 * for, and in which box of the Lohnausweis it goes.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5 Lohnarten
 */
export const WageTypesSchema = PayrollSchema.table(
  "wage_types",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    name: pg.text(),
    ...wageTypeFields(),
    accountId: accountIdReference(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "wage_types",
    }),
    pg
      .uniqueIndex(UniqueConstraint.WAGE_TYPES_ORGANIZATION_CODE_UIDX)
      .on(table.organizationId, table.code),
  ],
);

export const wageTypeIdReference = () =>
  pg
    .uuid()
    .references(() => WageTypesSchema.id)
    .notNull();

const wageTypeIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => WageTypesSchema.id, { onDelete: "cascade" })
    .notNull();

export const wageTypeContribution = PayrollSchema.enum(
  "wage_type_contribution",
  WageTypeContribution,
);

/**
 * The contributions a wage type is subject to: its amounts count in the salary each contribution
 * is calculated on, e.g. the AHV salary.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.1.2 Beitragspflicht
 */
export const WageTypeContributionsSchema = PayrollSchema.table(
  "wage_type_contributions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    wageTypeId: wageTypeIdCascadeReference(),
    contribution: wageTypeContribution().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_contributions_wage_type_contribution_uidx")
      .on(table.wageTypeId, table.contribution),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "wage_type_contributions",
    }),
  ],
);

/**
 * How the wages of a wage type can be paid, e.g. the monthly salary every month, the 13th month
 * salary every year or one time.
 */
export const WageTypeRecurrencesSchema = PayrollSchema.table(
  "wage_type_recurrences",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    wageTypeId: wageTypeIdCascadeReference(),
    recurrence: wageRecurrence().notNull(),
    ...auditFields(),
  },
  (table) => [
    pg
      .uniqueIndex("wage_type_recurrences_wage_type_recurrence_uidx")
      .on(table.wageTypeId, table.recurrence),
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "wage_type_recurrences",
    }),
  ],
);
