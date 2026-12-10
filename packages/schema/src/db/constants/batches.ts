/**
 * An open batch takes new payslips. A batch is closed once all its payslips are issued, possibly over
 * several transactions; a closed batch never opens again.
 */
export enum BatchStatus {
  OPEN = "open",
  CLOSED = "closed",
}
