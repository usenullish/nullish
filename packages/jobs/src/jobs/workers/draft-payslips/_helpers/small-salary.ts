import type { Records } from "@usenullish/nullish-schema/records";
import type { IssuedEmployeePayslip } from "./issued-payslips";

type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];

// Up to a yearly limit per employer (e.g. CHF 2,500), a salary pays no AHV/IV/EO and no ALV. Above it,
// both are owed on the whole salary, not only on the part above (AHV/IV Merkblatt 2.04, Ziffer 1).
//
// Whether the year ends above the limit is only known at its end, so the payslips charge nothing
// while the salary of the year so far, all the employments in the organization together, stays at or
// under the limit. The payslip that goes above it catches up the earlier months:
// - the AHV/IV/EO base is the salary of the year so far minus what earlier payslips already charged;
// - the ALV base comes from the yearly maximum salary, which catches up the earlier months itself.
//
// Note: a payslip bringing the year back under the limit, e.g. with a correction, gives nothing back.
// It has to be adjusted by hand.
//
// Note: the ALV catches up only the months of the same employment. With a second employment in the
// year, the months of the first one stay without ALV and have to be adjusted by hand.
// AHV/IV Merkblatt 2.04 Beiträge auf geringfügigen Löhnen and Swissdec ELM 6.0.1, Kap. 8.1.4
// AHV-/ALV-freie Personen
export const computeBaseOverLimit = ({
  base,
  issuedPayslips,
}: {
  base: Amount;
  issuedPayslips: IssuedEmployeePayslip[];
}): Amount => {
  const cumulatedBase = issuedPayslips.reduce((sum, issued) => sum + issued.bases.lines, base);

  const issuedSocialSecurityBase = issuedPayslips.reduce(
    (sum, issued) => sum + issued.bases.socialSecurity,
    0n,
  );

  return cumulatedBase - issuedSocialSecurityBase;
};
