import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { addressFields } from "../_address";
import { contactFields } from "../_communication";
import { date } from "../_temporal";
import { CivilStatus, LegalSex, ResidenceCategory } from "../../constants/employees";
import { CheckConstraint, UniqueConstraint } from "../../constants/constraints";

export const legalSex = PayrollSchema.enum("legal_sex", LegalSex);

export const civilStatus = PayrollSchema.enum("civil_status", CivilStatus);

export const residenceCategory = PayrollSchema.enum("residence_category", ResidenceCategory);

/**
 * Personendaten (Particulars) and Adresse der Person (ParticularsAddressType).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.2 Persönliche Daten (Particulars), Tabelle 7.2
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.3 Persönliche Daten - Adresse, Tabelle 7.3
 */
export const EmployeesSchema = PayrollSchema.table(
  "employees",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    number: pg.integer().notNull().default(0),
    socialInsuranceNumber: pg.varchar({ length: 16 }),
    lastName: pg.text().notNull(),
    firstName: pg.text().notNull(),
    legalSex: legalSex().notNull(),
    bornOn: date().notNull(),
    // Same as country code (ISO 3166-1 alpha-2) but, with 11 = unbekannt or 22 = staatenlos (NationalityType)
    // at the top
    nationality: pg.varchar({ length: 2 }).notNull(),
    civilStatus: civilStatus().notNull(),
    civilStatusOn: date(),
    residenceCategory: residenceCategory(),
    withholdingTaxCode: pg.text(),
    ...addressFields(),
    ...contactFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "employees",
    }),
    pg.uniqueIndex("employees_organization_number_uidx").on(table.organizationId, table.number),
    pg.check("employees_number_positive", sql`${table.number} > 0`),
    pg
      .uniqueIndex(UniqueConstraint.EMPLOYEES_ORGANIZATION_SOCIAL_INSURANCE_NUMBER_UIDX)
      .on(table.organizationId, table.socialInsuranceNumber),
    // AHV-Nummer. Swiss format for every organization, like the VAT number: nullish is only available
    // in Switzerland right now ;)
    pg.check(
      "employees_social_insurance_number_format",
      sql`${table.socialInsuranceNumber} ~ '^756\\.\\d{4}\\.\\d{4}\\.\\d{2}$'`,
    ),
    pg.check("employees_last_name_not_blank", sql`btrim(${table.lastName}) <> ''`),
    pg.check("employees_first_name_not_blank", sql`btrim(${table.firstName}) <> ''`),
    pg.check(
      CheckConstraint.EMPLOYEES_NATIONALITY_FORMAT,
      sql`${table.nationality} ~ '^([A-Z]{2}|11|22)$'`,
    ),
    pg.check(
      "employees_withholding_tax_code_not_blank",
      sql`btrim(${table.withholdingTaxCode}) <> ''`,
    ),
    pg.check(
      CheckConstraint.EMPLOYEES_RESIDENCE_CATEGORY_UNLESS_SWISS,
      sql`(${table.nationality} = 'CH') = (${table.residenceCategory} IS NULL)`,
    ),
    pg.check(
      CheckConstraint.EMPLOYEES_CIVIL_STATUS_ON_UNLESS_SINGLE_OR_UNKNOWN,
      sql`(${table.civilStatus} IN ('single', 'unknown')) = (${table.civilStatusOn} IS NULL)`,
    ),
    pg.check(
      CheckConstraint.EMPLOYEES_CIVIL_STATUS_ON_AFTER_BORN_ON,
      sql`${table.civilStatusOn} >= ${table.bornOn}`,
    ),
    pg.check(
      CheckConstraint.EMPLOYEES_LANGUAGE,
      sql`${table.language} IN ('de', 'fr', 'it', 'en')`,
    ),
  ],
);

export const employeeIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => EmployeesSchema.id, { onDelete: "cascade" })
    .notNull();
