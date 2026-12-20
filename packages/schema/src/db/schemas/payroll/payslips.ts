import { PayrollSchema } from "./_schema";
import { numeric, primaryKey } from "../_common";
import { organizationIdReference } from "../core/organizations";
import * as pg from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { auditFields } from "../_audit";
import { organizationPolicies } from "../_policies";
import { date } from "../_temporal";
import { currencyValue } from "../_currency";
import { employmentIdReference, positionIdReference } from "./employments";
import { employeeBankRelationIdReferenceOptional } from "./bank";
import { batchIdCascadeReference } from "./batches";
import { wageTypeIdReference } from "./wage-types";
import { organizationContributionRateIdReference } from "./organization-contribution-rates";
import { statutoryContributionRateIdReference } from "./statutory-contribution-rates";
import { individualContributionAmountIdReference } from "./individual-contribution-amounts";
import { statutoryAdminCostRateIdReference } from "./statutory-admin-cost-rates";
import {
  ContributionAmountMethod,
  PayslipAdminContributionPayer,
  PayslipContributionPayer,
} from "../../constants/contributions";
import { PayslipStatus } from "../../constants/payslips";
import { QUANTITY_DECIMALS } from "../../constants/invoices";
import { currencyFields } from "../_monetary";

export const payslipStatus = PayrollSchema.enum("payslip_status", PayslipStatus);

export const payslipContributionPayer = PayrollSchema.enum(
  "payslip_contribution_payer",
  PayslipContributionPayer,
);

export const payslipAdminContributionPayer = PayrollSchema.enum(
  "payslip_admin_contribution_payer",
  PayslipAdminContributionPayer,
);

export const contributionAmountMethod = PayrollSchema.enum(
  "contribution_amount_method",
  ContributionAmountMethod,
);

/**
 * Lohnabrechnung: the salary of an employment for a pay period, e.g. a month. It can come after the
 * employment ended, e.g. for a bonus or the last hours worked.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.7.5 Zahlung nach Austritt
 */
export const PayslipsSchema = PayrollSchema.table(
  "payslips",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    batchId: batchIdCascadeReference(),
    employmentId: employmentIdReference(),
    positionId: positionIdReference(),
    bankRelationId: employeeBankRelationIdReferenceOptional(),
    startOn: date().notNull(),
    endOn: date().notNull(),
    status: payslipStatus().notNull().default(PayslipStatus.DRAFT),
    ...currencyFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "payslips",
    }),
    pg.index("payslips_batch_idx").on(table.batchId),
    pg.index("payslips_employment_idx").on(table.employmentId),
    pg.index("payslips_position_idx").on(table.positionId),
    pg.check("payslips_end_after_start", sql`${table.endOn} >= ${table.startOn}`),
  ],
);

export const payslipIdCascadeReference = () =>
  pg
    .uuid()
    .references(() => PayslipsSchema.id, { onDelete: "cascade" })
    .notNull();

/**
 * The lines of a payslip: a wage type, a quantity and a unit price. A correction of a previous month
 * is a line with a negative amount.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.1.1 Rundung
 */
export const PayslipLinesSchema = PayrollSchema.table(
  "lines",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    wageTypeId: wageTypeIdReference(),
    quantity: numeric({ precision: 10, scale: QUANTITY_DECIMALS }).notNull(),
    unitPrice: currencyValue().notNull(),
    // Computed by a trigger, whatever the caller sets: the quantity × the unit price, rounded as the
    // payroll settings say when the payslip is in the base currency of the organization
    amount: currencyValue().notNull().default(0n),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "lines",
    }),
    pg.index("lines_payslip_idx").on(table.payslipId),
  ],
);

// Contribution paid by employee, employer or both
const contributionPayerFields = () => ({
  payer: payslipContributionPayer().notNull(),
});

// Admin contribution paid by employer only
const contributionAdminPayerFields = () => ({
  payer: payslipAdminContributionPayer().notNull(),
});

const contributionAmountFields = () => ({
  // The salary the rate applies to, e.g. the AHV salary, which the maximum salaries of the following
  // months and the yearly declaration add up.
  // - AHV row: base = 4,500.00 (the salary), rate 5.3 %, amount = 238.50
  // - Admin costs row: base = 477.00 (the related AHV contribution both side 238.50 + 238.50), rate 2.55 %, amount = 12.16
  // It can be negative, e.g. a retiree's AHV gives back in a month what an earlier month of the year
  // charged above the cumulated exemption (Swissdec ELM 6.0.1, Kap. 8.1.5).
  base: currencyValue().notNull(),
  // Computed by a trigger, whatever the caller sets: the base × the rate, rounded as the payroll
  // settings say when the payslip is in the base currency of the organization
  amount: currencyValue().notNull().default(0n),
});

/**
 * The contributions of a payslip at the rates set by law, one per rate and payer, e.g. the
 * AHV/IV/EO deducted from the salary and the AHV/IV/EO paid by the employer.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.7.3.3 Berechnung der
 * Versicherungsbeiträge and Kap. 8.13 Feldbeschreibungen AHV-AVS-Salary
 */
export const PayslipStatutoryContributionsSchema = PayrollSchema.table(
  "statutory_contributions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    statutoryContributionRateId: statutoryContributionRateIdReference(),
    ...contributionPayerFields(),
    ...contributionAmountFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "statutory_contributions",
    }),
    pg.index("statutory_contributions_payslip_idx").on(table.payslipId),
  ],
);

/**
 * The contributions of a payslip at the rates of the organization, one per rate and payer, e.g. the
 * non-occupational accident insurance deducted from the salary.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.7.3.3 Berechnung der
 * Versicherungsbeiträge
 */
export const PayslipOrganizationContributionsSchema = PayrollSchema.table(
  "organization_contributions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    organizationContributionRateId: organizationContributionRateIdReference(),
    ...contributionPayerFields(),
    ...contributionAmountFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "organization_contributions",
    }),
    pg.index("organization_contributions_payslip_idx").on(table.payslipId),
  ],
);

/**
 * The contributions of a payslip at the amounts set per person, one per amount and payer, e.g. the
 * BVG deducted from the salary and the BVG paid by the employer. A correction of a previous month
 * is entered by hand, e.g. a negative amount (BVG-Korrektur).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.6.6.4 BVG-Beitrag
 */
export const PayslipIndividualContributionsSchema = PayrollSchema.table(
  "individual_contributions",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    individualContributionAmountId: individualContributionAmountIdReference(),
    payer: payslipContributionPayer().notNull(),
    amountMethod: contributionAmountMethod().notNull(),
    // Computed by a trigger when calculated, whatever the caller sets: the monthly amount, or the
    // yearly amount divided by 12, rounded as the payroll settings say when the payslip is in the base
    // currency of the organization. Kept as entered when manual.
    amount: currencyValue().notNull().default(0n),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "individual_contributions",
    }),
    pg.index("individual_contributions_payslip_idx").on(table.payslipId),
  ],
);

/**
 * The admin costs of a payslip, at the rate the fund of the organization charges on a statutory
 * contribution, e.g. 2.55 % of the AHV/IV/EO contributions of the payslip, employee and employer
 * together, one row per payer.
 */
export const PayslipStatutoryAdminCostsSchema = PayrollSchema.table(
  "statutory_admin_costs",
  {
    id: primaryKey(),
    organizationId: organizationIdReference(),
    payslipId: payslipIdCascadeReference(),
    statutoryAdminCostRateId: statutoryAdminCostRateIdReference(),
    ...contributionAdminPayerFields(),
    ...contributionAmountFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "statutory_admin_costs",
    }),
    pg.index("statutory_admin_costs_payslip_idx").on(table.payslipId),
  ],
);
