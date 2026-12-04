/**
 * Geschlecht (SexType).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.2 Persönliche Daten (Particulars), Tabelle 7.2
 */
export enum LegalSex {
  FEMALE = "female", // weiblich (F)
  MALE = "male", // männlich (M)
}

/**
 * Zivilstand (CivilStatusType).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.2 Persönliche Daten (Particulars), Tabelle 7.2
 */
export enum CivilStatus {
  UNKNOWN = "unknown", // unbekannt
  SINGLE = "single", // ledig
  MARRIED = "married", // verheiratet
  WIDOWED = "widowed", // verwitwet
  DIVORCED = "divorced", // geschieden
  SEPARATED = "separated", // getrennt
  REGISTERED_PARTNERSHIP = "registered_partnership", // eingetragene Partnerschaft
  PARTNERSHIP_DISSOLVED_BY_LAW = "partnership_dissolved_by_law", // gerichtlich aufgelöste Partnerschaft
  PARTNERSHIP_DISSOLVED_BY_DEATH = "partnership_dissolved_by_death", // durch Tod aufgelöste Partnerschaft
  PARTNERSHIP_DISSOLVED_BY_DECLARATION_OF_LOST = "partnership_dissolved_by_declaration_of_lost", // durch Verschollenerklärung aufgelöste Partnerschaft
}

/**
 * Aufenthaltskategorien für Ausländer (ResidenceCategoryType).
 * Sofern es sich beim Arbeitnehmer nicht um einen Schweizer handelt, wird eine der folgen-
 * den Kategorien ausgewählt.
 *
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.2 Persönliche Daten (Particulars), Tabelle 7.2
 */
export enum ResidenceCategory {
  SHORT_TERM = "short_term", // Kurzaufenthalter (L)
  ANNUAL = "annual", // Jahresaufenthalter (B)
  SETTLED = "settled", // Niedergelassene (C)
  RESIDENT_WITH_GAINFUL_EMPLOYMENT = "resident_with_gainful_employment", // Aufenthaltsbewilligung mit Erwerbstätigkeit (Ci)
  CROSS_BORDER = "cross_border", // Grenzgänger (G)
  ASYLUM_SEEKER = "asylum_seeker", // Asylsuchende (N)
  NEED_FOR_PROTECTION = "need_for_protection", // Schutzbedürftige (S)
  PROVISIONALLY_ADMITTED = "provisionally_admitted", // Vorläufig Aufgenommene (F)
  NOTIFICATION_PROCEDURE_90_DAYS = "notification_procedure_90_days", // Meldeverfahren für kurzfristige Erwerbstätigkeit (90 Tage)
  NOTIFICATION_PROCEDURE_120_DAYS = "notification_procedure_120_days", // Meldeverfahren für kurzfristige Erwerbstätigkeit (120 Tage)
  OTHERS_NOT_SWISS = "others_not_swiss", // Andere (nicht Schweizer)
}

/**
 * Arbeitszeit (WorkingTime).
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 7.4.1 Arbeitszeit, Tabelle 7.5
 */
export enum WorkingTime {
  STEADY = "steady", // Regelmässig
  UNSTEADY = "unsteady", // Unregelmässig
}
