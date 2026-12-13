import { firstDayOfYear, nonNullish } from "@usenullish/nullish-common";
import type { PayslipOrganizationContribution } from "./drafts";
import type { IssuedOrganizationContribution } from "./issued-organization-contributions";
import { countThirtyDays } from "./thirty-days";

type Amount = PayslipOrganizationContribution["base"];

// The contributions to keep as they are and those whose rate has a yearly minimum or maximum salary
export const splitContributions = ({
  contributions,
}: {
  contributions: PayslipOrganizationContribution[];
}): [PayslipOrganizationContribution[], PayslipOrganizationContribution[]] =>
  contributions.reduce<[PayslipOrganizationContribution[], PayslipOrganizationContribution[]]>(
    ([standard, withSalaryRange], contribution) => {
      const {
        rate: { annualMinSalary, annualMaxSalary },
      } = contribution;

      if (nonNullish(annualMinSalary) || nonNullish(annualMaxSalary)) {
        return [standard, [...withSalaryRange, contribution]];
      }

      return [[...standard, contribution], withSalaryRange];
    },
    [[], []],
  );

type ComputeBaseArgs = {
  salary: Amount;
  rate: Pick<PayslipOrganizationContribution["rate"], "annualMinSalary" | "annualMaxSalary">;
  payslip: Pick<
    PayslipOrganizationContribution["payslip"],
    "startOn" | "endOn" | "employmentStartOn"
  >;
  issuedBases: IssuedOrganizationContribution["bases"];
};

// A rate can be charged only on the salary between a yearly minimum and maximum, e.g. from 99,000 to
// 300,000 for a sickness insurance. Like the ALV maximum, they are checked over the year, not month by
// month: the salary so far this year is compared to the minimum and maximum so far, and what the
// earlier payslips already charged is subtracted.
// - the minimum and maximum so far are the yearly ones ÷ 360 × the days employed this year;
// - the earlier payslips are those of the same employment and contract (contribution and code),
//   whatever their rate, e.g. a rate changed in July.
// Swissdec ELM 6.0.1, Kap. 8.7.3.3 Berechnung der Versicherungsbeiträge
export const computeBaseWithinSalaryRange = ({
  salary,
  rate,
  payslip,
  issuedBases,
}: ComputeBaseArgs): {
  base: Amount;
} => {
  const yearStartOn = firstDayOfYear(payslip.startOn);
  const startOn = payslip.employmentStartOn > yearStartOn ? payslip.employmentStartOn : yearStartOn;

  const days = BigInt(countThirtyDays({ startOn, endOn: payslip.endOn }));

  const prorate = (annualSalary: Amount): Amount => (annualSalary * days * 2n + 360n) / 720n;

  const cumulatedSalary = salary + issuedBases.lines;

  // e.g. from 99,000 to 300,000, in December: 120,000 so far is 21,000 over the minimum so far.
  const cumulatedMin = rate.annualMinSalary === null ? 0n : prorate(rate.annualMinSalary);
  const cumulatedMax = rate.annualMaxSalary === null ? null : prorate(rate.annualMaxSalary);

  const cappedSalary =
    cumulatedMax !== null && cumulatedSalary > cumulatedMax ? cumulatedMax : cumulatedSalary;

  const cumulatedBase = cappedSalary > cumulatedMin ? cappedSalary - cumulatedMin : 0n;

  return { base: cumulatedBase - issuedBases.contribution };
};
