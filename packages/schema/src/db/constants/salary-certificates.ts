/**
 * A salary certificate is a draft while its year can still change, issued once it is handed out. It
 * only moves forward; an issued certificate is corrected by a new one (Rektifikat).
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung, Rz 66a
 */
export enum SalaryCertificateStatus {
  DRAFT = "draft",
  ISSUED = "issued",
}

/**
 * What is marked on a salary certificate beyond its amounts, the same from one year to the next.
 * - free transport between home and work (Buchstabe F, Rz 9)
 * - canteen meals or lunch vouchers (Buchstabe G, Rz 10)
 * - expenses reimbursed by the standard rules, the cross in front of Ziffer 13.1.1 (Rz 52)
 * @see Wegleitung zum Ausfüllen des Lohnausweises bzw. der Rentenbescheinigung
 */
export enum SalaryCertificateMarker {
  FREE_TRANSPORT = "free_transport",
  CANTEEN_MEALS = "canteen_meals",
  STANDARD_EXPENSES = "standard_expenses",
}
