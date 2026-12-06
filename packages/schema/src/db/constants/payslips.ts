/**
 * An issued payslip is never changed nor cancelled: a correction goes on a later payslip, e.g. as a
 * negative amount.
 * @see Swissdec ELM 6.0.1, Richtlinien für Lohndatenverarbeitung, Kap. 8.7.5 Zahlung nach Austritt
 */
export enum PayslipStatus {
  DRAFT = "draft",
  ISSUED = "issued",
  PAID = "paid",
}
