import { nonNullish } from "@usenullish/nullish-common";
import type { Records } from "@usenullish/nullish-schema/records";
import type { PayslipStatutoryContribution } from "./drafts";
import type { IssuedEmployeePayslip } from "./issued-payslips";
import { countThirtyDays } from "./thirty-days";

export type AnnualMaxSalaryContribution = {
  contribution: PayslipStatutoryContribution;
  annualMaxSalary: NonNullable<PayslipStatutoryContribution["rate"]["annualMaxSalary"]>;
};

export type PayslipEmployment = PayslipStatutoryContribution["payslip"];

type Amount = Records["Payroll"]["PayslipLines"]["Select"]["amount"];
type AnnualMaxSalary = NonNullable<
  Records["Payroll"]["StatutoryContributionRates"]["Select"]["annualMaxSalary"]
>;

type ComputeBaseArgs = {
  salary: Amount;
  annualMaxSalary: AnnualMaxSalary;
  payslip: Pick<PayslipEmployment, "employmentId" | "startOn" | "endOn" | "employmentStartOn">;
  issuedPayslips: IssuedEmployeePayslip[];
};

// The contributions as they are, and those whose rate has a yearly maximum salary with that maximum,
// up to which the worker caps the base
export const splitAnnualMaxSalaryContributions = ({
  contributions,
}: {
  contributions: PayslipStatutoryContribution[];
}): [PayslipStatutoryContribution[], AnnualMaxSalaryContribution[]] =>
  contributions.reduce<[PayslipStatutoryContribution[], AnnualMaxSalaryContribution[]]>(
    ([withoutMax, withMax], contribution) => {
      const {
        rate: { annualMaxSalary },
      } = contribution;

      return nonNullish(annualMaxSalary)
        ? [withoutMax, [...withMax, { contribution, annualMaxSalary }]]
        : [[...withoutMax, contribution], withMax];
    },
    [[], []],
  );

// The ALV is only charged on the salary up to a yearly maximum (e.g. CHF 148,200). It is checked over
// the year, not month by month, so a bonus above the maximum in one month can still be charged when
// the other months are lower.
//
// For each payslip, we work out what may be charged so far this year and subtract what earlier
// payslips already charged:
// - what may be charged so far is the salary so far this year, at most the maximum so far;
// - the maximum so far is the yearly maximum ÷ 360 × the days employed this year, counted from
//   1 January or from the start of the employment (Merkblatt 2.08, Ziffer 3);
// - only the payslips of this employment count: the maximum applies to each employment on its own
//   (Merkblatt 2.08, Ziffer 1).
// AHV/IV Merkblatt 2.08 Beiträge an die Arbeitslosenversicherung, Ziffer 1, 3, 5 and 6, and Swissdec
// ELM 6.0.1, Kap. 8.7.3.3 Berechnung der Versicherungsbeiträge
export const computeBaseUpToMaxSalary = ({
  salary,
  annualMaxSalary,
  payslip,
  issuedPayslips,
}: ComputeBaseArgs): {
  base: Amount;
} => {
  const yearStartOn = new Date(Date.UTC(payslip.startOn.getUTCFullYear(), 0, 1));
  const startOn = payslip.employmentStartOn > yearStartOn ? payslip.employmentStartOn : yearStartOn;

  // - Employed since before the year, March payslip: 1 January to 31 March = 90 days.
  // - Hired on 15 March, March payslip: 15 to 31 March = 16 days.
  // - Hired on 15 March, April payslip: 15 March to 30 April = 46 days.
  const days = BigInt(countThirtyDays({ startOn, endOn: payslip.endOn }));

  const employmentPayslips = issuedPayslips.filter(
    ({ employmentId, paysUnemploymentInsurance }) =>
      employmentId === payslip.employmentId && paysUnemploymentInsurance,
  );

  const cumulatedSalary = employmentPayslips.reduce(
    (sum, issued) => sum + issued.bases.lines,
    salary,
  );

  // ALV max 148,200 × days / 360, so the cap up to now. e.g. 148,200 × 60 days / 360 = 24,700.
  const cumulatedMax = (annualMaxSalary * days * 2n + 360n) / 720n;

  const cumulatedBase = cumulatedSalary < cumulatedMax ? cumulatedSalary : cumulatedMax;

  // What the earlier payslips were actually charged on
  const issuedBase = employmentPayslips.reduce(
    (sum, issued) => sum + issued.bases.unemploymentInsurance,
    0n,
  );

  return { base: cumulatedBase - issuedBase };
};
