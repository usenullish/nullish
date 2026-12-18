/**
 * Lohnartentypen: aufbauend (positiv) oder abbauend (negativ).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.1 Lohnartenverwaltung
 */
export enum WageTypeKind {
  EARNING = "earning", // aufbauend (+)
  DEDUCTION = "deduction", // abbauend (-)
}

/**
 * The contributions of the insurances a wage type is subject to (Pflichtigkeit).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.1.2 Beitragspflicht and
 * Kap. 5.2.1 Musterlohnarten
 */
export enum WageTypeContribution {
  SOCIAL_SECURITY = "social_security", // AHV/IV/EO/ALV
  ACCIDENT_INSURANCE = "accident_insurance", // UVG
  SICKNESS_INSURANCE = "sickness_insurance", // KTG
}

/**
 * Ziffern des Lohnausweises (Formular 11).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 5.2.1 Musterlohnarten, Spalte Lohnausweis
 */
export enum SalaryCertificateBox {
  BOX_1 = "1", // Lohn
  BOX_2_1 = "2.1", // Verpflegung, Unterkunft
  BOX_2_2 = "2.2", // Privatanteil Geschäftsfahrzeug
  BOX_2_3 = "2.3", // Andere Gehaltsnebenleistungen
  BOX_3 = "3", // Unregelmässige Leistungen
  BOX_4 = "4", // Kapitalleistungen
  BOX_5 = "5", // Beteiligungsrechte
  BOX_6 = "6", // Verwaltungsratsentschädigungen
  BOX_7 = "7", // Andere Leistungen
  BOX_9 = "9", // Beiträge AHV/IV/EO/ALV/NBUV
  BOX_10_1 = "10.1", // Berufliche Vorsorge, ordentliche Beiträge
  BOX_10_2 = "10.2", // Berufliche Vorsorge, Beiträge für den Einkauf
  BOX_12 = "12", // Quellensteuerabzug
  BOX_13_1_1 = "13.1.1", // Effektive Spesen: Reise, Verpflegung, Übernachtung
  BOX_13_1_2 = "13.1.2", // Effektive Spesen: Übrige
  BOX_13_2_1 = "13.2.1", // Pauschalspesen: Repräsentation
  BOX_13_2_2 = "13.2.2", // Pauschalspesen: Auto
  BOX_13_2_3 = "13.2.3", // Pauschalspesen: Übrige
  BOX_13_3 = "13.3", // Beiträge an die Weiterbildung
}

/**
 * The boxes in which the kind of the amount (Art) must be stated.
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung, Rz 26, 27, 28, 31, 54 and 58
 */
export const SALARY_CERTIFICATE_KIND_BOXES = [
  SalaryCertificateBox.BOX_2_3,
  SalaryCertificateBox.BOX_3,
  SalaryCertificateBox.BOX_4,
  SalaryCertificateBox.BOX_7,
  SalaryCertificateBox.BOX_13_1_2,
  SalaryCertificateBox.BOX_13_2_3,
] as const;
