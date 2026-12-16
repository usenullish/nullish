/**
 * The status of a batch follows its payslips: draft while it takes new payslips, issued once all its
 * payslips are issued, possibly over several transactions, and paid once all are paid. It only moves
 * forward.
 */
export enum BatchStatus {
  DRAFT = "draft",
  ISSUED = "issued",
  PAID = "paid",
}
