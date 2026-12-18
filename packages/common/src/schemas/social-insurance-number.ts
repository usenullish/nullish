import * as z from "zod";

export const SOCIAL_INSURANCE_NUMBER_REGEX = /^756\.\d{4}\.\d{4}\.\d{2}$/;

// source: https://gist.github.com/star26bsd/6d044e17d090949ad062d1f8dc8ba2a2
const isCheckDigitValid = (value: string): boolean => {
  const digits = [...value.replaceAll(".", "")].map(Number);

  // Calculate the check digit using the EAN13 algorithm
  const sum = digits.slice(0, 12).reduce((total, digit, i) => {
    const factor = (11 - i) % 2 === 0 ? 3 : 1;
    return total + digit * factor;
  }, 0);

  const checkDigit = (10 - (sum % 10)) % 10;

  // Compare calculated check digit with the last digit of cleaned AHV number
  return checkDigit === digits[12];
};

// Die AHV-Nummer setzt sich aus folgenden Elementen zusammen:
//
// - Stellen 1 bis 3: das Präfix «756» ist die Kodifikation des ausgebenden Landes (Schweiz) nach der Norm ISO 3166-numeric.
//   NB: Das Präfix ist unveränderlich. Ausnahmslos alle ausgegebenen AHV-Nummern beginnen mit «756».
// - Stellen 4 bis 12: eine Zufallszahl im Bereich zwischen 0 und 999 999 999, die bei der Zuweisung einer AHV-Nummer aus den noch nicht verbrauchten Zahlen gezogen wird.
// - Stelle 13: aus den ersten 12 Ziffern berechnete Prüfziffer gemäss der Norm EAN-13. Für weitere Informationen: Wegleitung über Versicherungsausweis und individuelles Konto (WL VA/IK), Anhang 7.
//
// Die AHV-Nummer ist ein «nicht sprechender» Identifikator: Die alleinige Kenntnis der AHV-Nummer liefert keine Informationen über die Person.
//
// @see // https://www.zas.admin.ch/de/ahv-nummer-identifikator
export const SocialInsuranceNumberSchema = z
  .string()
  .regex(SOCIAL_INSURANCE_NUMBER_REGEX, {
    error: "Invalid Swiss social insurance number format",
    abort: true,
  })
  .refine(isCheckDigitValid, "Invalid Swiss social insurance number");
