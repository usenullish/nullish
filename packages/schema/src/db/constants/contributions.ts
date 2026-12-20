import { WageTypeContribution } from "./wage-types";

/**
 * The contributions whose rates are set by law, the same for every organization and employee.
 *
 * In other words, the rates of these contributions are the same for every organization and are
 * provided by nullish (through an SQL seed).
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1 AHV/ALV
 */
export enum StatutoryContribution {
  SOCIAL_SECURITY = "social_security", // AHV/IV/EO
  UNEMPLOYMENT_INSURANCE = "unemployment_insurance", // ALV
}

/**
 * The statutory contributions the fund of an organization charges admin costs on: the AHV/IV/EO
 * only (there are none on the ALV).
 *
 * @see AHV/IV Merkblatt 2.08, Beiträge an die Arbeitslosenversicherung, Ziffer 7
 */
export const StatutoryAdminCostContribution = {
  SOCIAL_SECURITY: StatutoryContribution.SOCIAL_SECURITY,
} as const;

/**
 * The contributions whose rates are set by the contracts of the organization with its fund and
 * insurers.
 *
 * In other words, these rates are specific to each organization.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8 Versicherungen
 */
export enum OrganizationContribution {
  FAMILY_ALLOWANCE = "family_allowance", // FAK
  OCCUPATIONAL_ACCIDENT_INSURANCE = "occupational_accident_insurance", // BUV
  NON_OCCUPATIONAL_ACCIDENT_INSURANCE = "non_occupational_accident_insurance", // NBUV
  SICKNESS_INSURANCE = "sickness_insurance", // KTG
  SUPPLEMENTARY_ACCIDENT_INSURANCE = "supplementary_accident_insurance", // UVGZ
}

/**
 * The contributions calculated on a salary, whose bases are summed per employment and year. The
 * individual contributions have none, their amounts are set per person.
 */
export const EmploymentAggregateContribution = {
  ...StatutoryContribution,
  ...OrganizationContribution,
} as const;

/**
 * Where each organization contribution takes its base from:
 * - the lines whose wage type is subject to a given contribution, e.g. the KTG on the lines subject
 *   to the KTG;
 * - the base of a statutory contribution, e.g. the FAK on the AHV base.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.1.2 Beitragspflicht and
 * Kap. 8.2 Familienzulagen
 */
export const ORGANIZATION_CONTRIBUTION_BASES: Record<
  OrganizationContribution,
  { wageType: WageTypeContribution } | { statutory: StatutoryContribution }
> = {
  [OrganizationContribution.FAMILY_ALLOWANCE]: { statutory: StatutoryContribution.SOCIAL_SECURITY },
  [OrganizationContribution.OCCUPATIONAL_ACCIDENT_INSURANCE]: {
    wageType: WageTypeContribution.ACCIDENT_INSURANCE,
  },
  [OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE]: {
    wageType: WageTypeContribution.ACCIDENT_INSURANCE,
  },
  [OrganizationContribution.SICKNESS_INSURANCE]: {
    wageType: WageTypeContribution.SICKNESS_INSURANCE,
  },
  [OrganizationContribution.SUPPLEMENTARY_ACCIDENT_INSURANCE]: {
    wageType: WageTypeContribution.ACCIDENT_INSURANCE,
  },
};

/**
 * The contributions whose amounts are set per person, e.g. the BVG contributions the pension fund
 * calculates for each insured person.
 *
 * In other words, these amounts are specific to each employee.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.6.6.4 BVG-Beitrag
 */
export enum IndividualContribution {
  OCCUPATIONAL_PENSION = "occupational_pension", // BVG
}

/**
 * The period an individual contribution amount covers, e.g. the monthly amount entered by hand or
 * the yearly amount the pension fund sends (BVG-Jahresbeitrag).
 */
export enum ContributionPeriodicity {
  MONTHLY = "monthly",
  YEARLY = "yearly",
}

/**
 * How the amount of an individual contribution of a payslip is obtained: calculated from the
 * individual contribution amount of the employment, or entered by hand, e.g. a correction of a
 * previous month (BVG-Korrektur).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.6.6.4 BVG-Beitrag
 */
export enum ContributionAmountMethod {
  CALCULATED = "calculated",
  MANUAL = "manual",
}

/**
 * Who pays a contribution rate. With employee and employer, each of them pays the rate, e.g.
 * AHV/IV/EO 5.3 % deducted from the salary and 5.3 % paid by the employer.
 */
export enum ContributionPayer {
  EMPLOYEE = "employee",
  EMPLOYER = "employer",
  EMPLOYEE_AND_EMPLOYER = "employee_and_employer",
}

/**
 * Who pays an admin cost rate: in Switzerland, only the employer.
 *
 * @see AHV/IV Merkblatt 2.01, Lohnbeiträge an die AHV, die IV und die EO, Ziffer 3
 */
export const ContributionAdminPayer = {
  EMPLOYER: ContributionPayer.EMPLOYER,
} as const;

/**
 * Who pays a contribution row of a payslip: the employee or the employer, never both.
 *
 * ContributionPayer also has "employee and employer", for a rate entered once for both, e.g. the
 * AHV 5.3 %. On a payslip, that rate gives two rows: the employee's, deducted from the salary, and
 * the employer's.
 */
export enum PayslipContributionPayer {
  EMPLOYEE = "employee",
  EMPLOYER = "employer",
}

/**
 * Who pays the admin costs of a payslip: in Switzerland, only the employer.
 *
 * @see AHV/IV Merkblatt 2.01, Lohnbeiträge an die AHV, die IV und die EO, Ziffer 3
 */
export const PayslipAdminContributionPayer = {
  EMPLOYER: PayslipContributionPayer.EMPLOYER,
} as const;

export enum PayslipContributionType {
  STATUTORY = "statutory",
  ORGANIZATION = "organization",
  INDIVIDUAL = "individual",
  ADMIN_COST = "admin_cost",
}

export enum PayslipLineContributionType {
  LINE = "line",
  CONTRIBUTION = "contribution",
}

/**
 * The exemption an employee gives up to pay the contributions anyway: the retiree exemption, e.g.
 * CHF 1,400 a month of the AHV, or the small salary, e.g. up to CHF 2,500 a year per employer.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1.1 AHV-Freibetrag and
 * Kap. 8.1.4 AHV-/ALV-freie Personen
 */
export enum ExemptionWaiverType {
  RETIREE = "retiree",
  SMALL_SALARY = "small_salary",
}

// Swissdec ELM writes the premium rates with four decimals (Percent4DigitType), e.g. 0.9660 %
export const CONTRIBUTION_RATE_DECIMALS = 4;
