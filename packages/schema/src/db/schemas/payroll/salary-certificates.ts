import { PayrollSchema } from "./_schema";
import { primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { employeeIdCascadeReference } from "./employees";
import { SalaryCertificateStatus } from "../../constants/salary-certificates";

export const salaryCertificateStatus = PayrollSchema.enum(
  "salary_certificate_status",
  SalaryCertificateStatus,
);

/**
 * The salary certificate of an employee for a year, covering all their employments of the year,
 * created as a draft when their first payslip of the year is issued and issued once the year is
 * complete (on demand). Its amounts are summed from the issued payslips of the year by the box of their wage types, its
 * period runs from the first entry to the last exit of the year.
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung, Rz 7 and 8
 */
export const SalaryCertificatesSchema = PayrollSchema.table(
  "salary_certificates",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    employeeId: employeeIdCascadeReference(),
    year: pg.integer().notNull(),
    status: salaryCertificateStatus().notNull().default(SalaryCertificateStatus.DRAFT),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "salary_certificates",
    }),
    pg.uniqueIndex("salary_certificates_employee_year_uidx").on(table.employeeId, table.year),
  ],
);

const salaryCertificateIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => SalaryCertificatesSchema.id, { onDelete: "cascade" })
    .notNull();

/**
 * ⚠️ Swiss specific structure because there isn't really any straightforward way around it (unfortunately 😢).
 *
 * What the certificate (Lohnausweis, formular 11) needs beyond the payslips, filled in by hand:
 * - free transport between home and work (Buchstabe F, Rz 9)
 * - canteen meals or lunch vouchers (Buchstabe G, Rz 10)
 * - expenses reimbursed by the standard rules, the cross in front of Ziffer 13.1.1 (Rz 52)
 * - the fringe benefits the employer cannot value (Ziffer 14, Rz 62)
 * - the remarks (Ziffer 15, Rz 63)
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung
 */
export const SalaryCertificateAttributesSchema = PayrollSchema.table(
  "salary_certificate_attributes",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    salaryCertificateId: salaryCertificateIdCascadeReference(),
    freeTransport: pg.boolean().notNull().default(false),
    canteenMeals: pg.boolean().notNull().default(false),
    standardExpenses: pg.boolean().notNull().default(false),
    fringeBenefits: pg.text(),
    remarks: pg.text(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "salary_certificate_attributes",
    }),
    pg
      .uniqueIndex("salary_certificate_attributes_salary_certificate_uidx")
      .on(table.salaryCertificateId),
  ],
);
