/**
 * The wage types the payroll calculates itself, from the rates of the insurances.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.2.1 Musterlohnarten
 */
export enum SystemWageTypePurpose {
  SOCIAL_SECURITY_CONTRIBUTION = "social_security_contribution", // AHV-Beitrag (5010)
  UNEMPLOYMENT_INSURANCE_CONTRIBUTION = "unemployment_insurance_contribution", // ALV-Beitrag (5012)
  ACCIDENT_INSURANCE_CONTRIBUTION = "accident_insurance_contribution", // NBUV-Beitrag (5020)
  SICKNESS_INSURANCE_CONTRIBUTION = "sickness_insurance_contribution", // KTG-Beitrag (5040)
}
