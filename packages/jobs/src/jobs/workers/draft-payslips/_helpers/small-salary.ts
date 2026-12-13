import { nonNullish } from "@usenullish/nullish-common";
import { StatutoryContribution } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import type { PayslipStatutoryContribution } from "./drafts";
import type { IssuedEmployeePayslip } from "./issued-payslips";

type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];
type SmallSalaryAnnualLimit = NonNullable<
  Records["Payroll"]["StatutoryContributionRates"]["Select"]["smallSalaryAnnualLimit"]
>;

export type SmallSalaryResult = { type: "owed"; base: Amount } | { type: "exempted" };

type ComputeBaseArgs = {
  contribution: PayslipStatutoryContribution["rate"]["contribution"];
  base: Amount;
  smallSalaryAnnualLimit: SmallSalaryAnnualLimit;
  issuedPayslips: IssuedEmployeePayslip[];
};

export type SmallSalaryContribution = {
  contribution: PayslipStatutoryContribution;
  smallSalaryAnnualLimit: NonNullable<
    PayslipStatutoryContribution["rate"]["smallSalaryAnnualLimit"]
  >;
};

// The contributions as they are, and those of a payslip with the small salary exemption with the
// yearly limit of their rate, up to which the worker charges nothing
export const splitSmallSalaryContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], SmallSalaryContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], SmallSalaryContribution[]]>(
    ([withoutSmallSalaryLimit, withSmallSalaryLimit], contribution) => {
      const {
        hasSmallSalaryExemption,
        rate: { smallSalaryAnnualLimit },
      } = contribution;

      return hasSmallSalaryExemption && nonNullish(smallSalaryAnnualLimit)
        ? [
            withoutSmallSalaryLimit,
            [...withSmallSalaryLimit, { contribution, smallSalaryAnnualLimit }],
          ]
        : [[...withoutSmallSalaryLimit, contribution], withSmallSalaryLimit];
    },
    [[], []],
  );

// Up to a yearly limit per employer (e.g. CHF 2,500), a salary pays no AHV/IV/EO and no ALV. Above it,
// both are owed on the whole salary, not only on the part above (AHV/IV Merkblatt 2.04, Ziffer 1).
//
// Whether the year ends above the limit is only known at its end, so the payslips charge nothing
// while the salary of the year so far, all the employments in the organization together, stays at or
// under the limit. The payslip that goes above it catches up the earlier months:
// - the AHV/IV/EO base is the salary of the year so far minus what earlier payslips already charged;
// - the ALV keeps its base, since the yearly maximum salary already catches up the earlier months.
//
// Note: a payslip bringing the year back under the limit, e.g. with a correction, gives nothing back.
// It has to be adjusted by hand.
//
// Note: the ALV catches up only the months of the same employment. With a second employment in the
// year, the months of the first one stay without ALV and have to be adjusted by hand.
// AHV/IV Merkblatt 2.04 Beiträge auf geringfügigen Löhnen and Swissdec ELM 6.0.1, Kap. 8.1.4
// AHV-/ALV-freie Personen
export const computeBaseOverLimit = ({
  contribution,
  base,
  smallSalaryAnnualLimit,
  issuedPayslips,
}: ComputeBaseArgs): SmallSalaryResult => {
  const cumulatedBase = issuedPayslips.reduce((sum, issued) => sum + issued.bases.lines, base);

  if (cumulatedBase <= smallSalaryAnnualLimit) {
    return { type: "exempted" };
  }

  // TODO: this should not find place here we are mixing concerns
  if (contribution !== StatutoryContribution.SOCIAL_SECURITY) {
    return { type: "owed", base };
  }

  const issuedSocialSecurityBase = issuedPayslips.reduce(
    (sum, issued) => sum + issued.bases.socialSecurity,
    0n,
  );

  return { type: "owed", base: cumulatedBase - issuedSocialSecurityBase };
};
