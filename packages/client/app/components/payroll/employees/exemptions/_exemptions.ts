import { isNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";

type Employment = Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];
type ExemptionWaiver = Api["ExemptionWaivers"]["Client"]["ExemptionWaiver"];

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
