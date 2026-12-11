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
import { contributionPayer } from "./contributions";
import { organizationContributionRateIdReference } from "./organization-contribution-rates";
import { statutoryContributionRateIdReference } from "./statutory-contribution-rates";
import { individualContributionAmountIdReference } from "./individual-contribution-amounts";
import { ContributionAmountMethod } from "../../constants/contributions";
import { PayslipStatus } from "../../constants/payslips";
import { QUANTITY_DECIMALS } from "../../constants/invoices";
import { currencyCodeReference } from "../core/currencies";
import { EXCHANGE_RATE_DECIMALS, EXCHANGE_RATE_PRECISION } from "../../constants/currencies";

export const payslipStatus = PayrollSchema.enum("payslip_status", PayslipStatus);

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
    // TODO: extract the currency and the exchange rate of monetaryFields() into a helper shared with
    // the payslips, which have no VAT rate
    currency: currencyCodeReference(),
    exchangeRate: numeric({ precision: EXCHANGE_RATE_PRECISION, scale: EXCHANGE_RATE_DECIMALS })
      .notNull()
      .default(1),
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
    amount: currencyValue().notNull(),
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

const contributionFields = () => ({
  payer: contributionPayer().notNull(),
  // The salary the rate applies to, e.g. the AHV salary, which the maximum salaries of the following
  // months and the yearly declaration add up
  base: currencyValue().notNull(),
  // Computed by a trigger, whatever the caller sets: the base × the rate, rounded as the payroll
  // settings say when the payslip is in the base currency of the organization
  amount: currencyValue().notNull(),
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
    ...contributionFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "statutory_contributions",
    }),
    pg.index("statutory_contributions_payslip_idx").on(table.payslipId),
    pg.check(
      "statutory_contributions_payer_single",
      sql`${table.payer} <> 'employee_and_employer'`,
    ),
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
    ...contributionFields(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "organization_contributions",
    }),
    pg.index("organization_contributions_payslip_idx").on(table.payslipId),
    pg.check(
      "organization_contributions_payer_single",
      sql`${table.payer} <> 'employee_and_employer'`,
    ),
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
    payer: contributionPayer().notNull(),
    amountMethod: contributionAmountMethod().notNull(),
    // Computed by a trigger when calculated, whatever the caller sets: the monthly amount, or the
    // yearly amount divided by 12, rounded as the payroll settings say when the payslip is in the base
    // currency of the organization. Kept as entered when manual.
    amount: currencyValue().notNull(),
    ...auditFields(),
  },
  (table) => [
    ...organizationPolicies({
      organizationId: table.organizationId,
      tableName: "individual_contributions",
    }),
    pg.index("individual_contributions_payslip_idx").on(table.payslipId),
    pg.check(
      "individual_contributions_payer_single",
      sql`${table.payer} <> 'employee_and_employer'`,
    ),
  ],
);
