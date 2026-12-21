import type { Api } from "@usenullish/nullish-schema/server";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import type { Insurance } from "~/context/form/new-insurance.form";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

export const insuranceKey = ({
  contribution,
  code,
}: Pick<Insurance, "contribution" | "code">): string => `${contribution}:${code ?? ""}`;

export const insurancesFromRates = (rates: ContributionRateSummary[]): Insurance[] =>
  rates
    .flatMap((summary) =>
      summary.type === ContributionRateType.ORGANIZATION
        ? [{ contribution: summary.rate.contribution, code: summary.rate.code }]
        : [],
    )
    .map((insurance) => ({ ...insurance, key: insuranceKey(insurance) }))
    .filter(
      (insurance, index, insurances) =>
        insurances.findIndex(({ key }) => key === insurance.key) === index,
    )
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );

export const availableInsurances = ({
  insurances,
  contributions,
}: {
  insurances: Insurance[];
  contributions: Pick<Insurance, "contribution" | "code">[];
}): Insurance[] => {
  const taken = contributions.map(insuranceKey);

  return insurances.filter(({ key }) => !taken.includes(key));
};
