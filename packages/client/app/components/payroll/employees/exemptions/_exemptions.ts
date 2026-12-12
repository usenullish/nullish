import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";

type StatutoryAge = Api["StatutoryAges"]["Client"]["StatutoryAge"];
type Employee = Api["Employees"]["Client"]["Employee"];
type Employment = Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
type ExemptionWaiver = Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];

const addMonths = ({ date, months }: { date: Date; months: number }): Date => {
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), month + 1, 0)).getUTCDate();

  return new Date(Date.UTC(date.getUTCFullYear(), month, Math.min(date.getUTCDate(), lastDay)));
};

// An age applies to the people who reach it in whole years during its dates, e.g. a woman born in
// 1962 turns 64 in 2026, whose row says 64 years and 6 months. When two apply, the earlier counts,
// e.g. born in 1963: 64 years and 9 months (2027), not 65 (2028).
export const retirementYear = ({
  employee: { bornOn, legalSex },
  ages,
}: {
  employee: Pick<Employee, "bornOn" | "legalSex">;
  ages: StatutoryAge[];
}): Option<number> =>
  ages
    .filter((age) => age.legalSex === legalSex)
    .filter(({ startOn, endOn, retirementAgeMonths }) => {
      const wholeYears = addMonths({
        date: bornOn,
        months: Math.floor(retirementAgeMonths / 12) * 12,
      });

      return startOn <= wholeYears && (isNullish(endOn) || wholeYears <= endOn);
    })
    .map(({ retirementAgeMonths }) => addMonths({ date: bornOn, months: retirementAgeMonths }))
    .toSorted((a, b) => a.getTime() - b.getTime())
    .at(0)
    ?.getUTCFullYear();

const covers = ({
  year,
  waiver: { startYear, endYear },
}: {
  year: number;
  waiver: ExemptionWaiver;
}): boolean => startYear <= year && (endYear === null || year <= endYear);

export const exemptionWaiverStartYears = ({
  firstYear,
  employment,
  others,
  currentYear,
}: {
  firstYear: number;
  employment: Employment;
  others: ExemptionWaiver[];
  currentYear: number;
}): number[] => {
  const first = Math.max(firstYear, employment.startOn.getUTCFullYear());
  const last = employment.endOn?.getUTCFullYear() ?? Math.max(first, currentYear + 1);

  return last < first
    ? []
    : Array.from({ length: last - first + 1 }, (_, i) => last - i).filter(
        (year) => !others.some((waiver) => covers({ year, waiver })),
      );
};

export const exemptionWaiverEndYears = ({
  startYear,
  others,
  currentYear,
}: {
  startYear: number;
  others: ExemptionWaiver[];
  currentYear: number;
}): { years: number[]; openEnded: boolean } => {
  const next = others
    .map(({ startYear: year }) => year)
    .filter((year) => year > startYear)
    .toSorted((a, b) => a - b)
    .at(0);

  const last = isNullish(next) ? Math.max(startYear, currentYear + 1) : next - 1;

  return {
    years: Array.from({ length: last - startYear + 1 }, (_, i) => startYear + i),
    openEnded: isNullish(next),
  };
};
