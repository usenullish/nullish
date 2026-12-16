/**
 * A salary certificate is a draft while its year can still change, issued once it is handed out. It
 * only moves forward; an issued certificate is corrected by a new one (Rektifikat).
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung, Rz 66a
 */
export enum SalaryCertificateStatus {
  DRAFT = "draft",
  ISSUED = "issued",
}
