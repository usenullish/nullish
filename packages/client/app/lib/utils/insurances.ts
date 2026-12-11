import type { Api } from "@usenullish/nullish-schema/server";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";

type EmploymentContribution = Api["EmploymentContributions"]["Client"]["EmploymentContribution"];

export type Insurance = Pick<EmploymentContribution, "contribution" | "code">;

export const insuranceKey = ({ contribution, code }: Insurance): string =>
  `${contribution}:${code ?? ""}`;

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);


export const insurancesFromRates = (rates: ContributionRateSummary[]): Insurance[] =>
  rates
    .flatMap((summary) =>
      summary.type === ContributionRateType.ORGANIZATION
        ? [{ contribution: summary.rate.contribution, code: summary.rate.code }]
        : [],
    )
    .filter(
      (insurance, index, insurances) =>
        insurances.findIndex((other) => insuranceKey(other) === insuranceKey(insurance)) === index,
    )
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );
