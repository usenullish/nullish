import {
  IndividualContribution,
  OrganizationContribution,
  StatutoryContribution,
} from "./contributions";

/**
 * The deductions the payroll system generates on every payslip, e.g. the AHV contribution. They
 * cannot be entered as a wage.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.2.1 Musterlohnarten
 */
export enum SystemWageTypePurpose {
  SOCIAL_SECURITY_CONTRIBUTION = "social_security_contribution", // AHV-Beitrag (Swissdec code: 5010)
  UNEMPLOYMENT_INSURANCE_CONTRIBUTION = "unemployment_insurance_contribution", // ALV-Beitrag (5012)
  ACCIDENT_INSURANCE_CONTRIBUTION = "accident_insurance_contribution", // NBUV-Beitrag (5020)
  SICKNESS_INSURANCE_CONTRIBUTION = "sickness_insurance_contribution", // KTG-Beitrag (5040)
  OCCUPATIONAL_PENSION_CONTRIBUTION = "occupational_pension_contribution", // BVG-Beitrag (5050)
}

/**
 * The system wage type of each employee contribution, e.g. AHV is 5010.
 */
export const SYSTEM_WAGE_TYPE_CONTRIBUTIONS: Partial<
  Record<
    StatutoryContribution | OrganizationContribution | IndividualContribution,
    SystemWageTypePurpose
  >
> = {
  [StatutoryContribution.SOCIAL_SECURITY]: SystemWageTypePurpose.SOCIAL_SECURITY_CONTRIBUTION,
  [StatutoryContribution.UNEMPLOYMENT_INSURANCE]:
    SystemWageTypePurpose.UNEMPLOYMENT_INSURANCE_CONTRIBUTION,
  [OrganizationContribution.NON_OCCUPATIONAL_ACCIDENT_INSURANCE]:
    SystemWageTypePurpose.ACCIDENT_INSURANCE_CONTRIBUTION,
  [OrganizationContribution.SICKNESS_INSURANCE]:
    SystemWageTypePurpose.SICKNESS_INSURANCE_CONTRIBUTION,
  [IndividualContribution.OCCUPATIONAL_PENSION]:
    SystemWageTypePurpose.OCCUPATIONAL_PENSION_CONTRIBUTION,
};
