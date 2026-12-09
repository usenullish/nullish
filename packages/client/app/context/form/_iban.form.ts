export const normalizeIban = (iban: FormDataEntryValue | null) =>
  typeof iban === "string" ? iban.replace(/\s/g, "").toUpperCase() : iban;
