/**
 * The contributions whose rates are set by law, the same for every organization and employee.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.1 AHV/ALV
 */
export enum StatutoryContribution {
  SOCIAL_SECURITY = "social_security", // AHV/IV/EO
  UNEMPLOYMENT_INSURANCE = "unemployment_insurance", // ALV
}

/**
 * The contributions whose rates are set by the contracts of the organization with its fund and
 * insurers.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8 Versicherungen
 */
export enum Contribution {
  // AHV-Verwaltungskosten: charged by the compensation fund at its own rate, calculated on the
  // AHV/IV/EO contributions rather than on the salary
  SOCIAL_SECURITY_ADMIN_COSTS = "social_security_admin_costs",
  FAMILY_ALLOWANCE = "family_allowance", // FAK
  OCCUPATIONAL_ACCIDENT_INSURANCE = "occupational_accident_insurance", // BUV
  NON_OCCUPATIONAL_ACCIDENT_INSURANCE = "non_occupational_accident_insurance", // NBUV
  SICKNESS_INSURANCE = "sickness_insurance", // KTG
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

// Swissdec ELM writes the premium rates with four decimals (Percent4DigitType), e.g. 0.9660 %
export const CONTRIBUTION_RATE_DECIMALS = 4;
