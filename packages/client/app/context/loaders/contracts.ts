import type { Api } from "@usenullish/nullish-schema/server";
import { isNullish } from "@usenullish/nullish-common";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";

export type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];
export type OrganizationContributionRate = Extract<
  ContributionRateSummary,
  { type: ContributionRateType.ORGANIZATION }
>["rate"];

export type Contract = Pick<OrganizationContributionRate, "contribution" | "code"> & {
  key: string;
  rateId: OrganizationContributionRate["id"];
  rates: OrganizationContributionRate[];
};

export const contractKey = ({
  contribution,
  code,
}: Pick<Contract, "contribution" | "code">): string => `${contribution}:${code ?? ""}`;

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

const isRateValidOn = ({
  rate: { startOn, endOn },
  validOn,
}: {
  rate: OrganizationContributionRate;
  validOn: Date;
}): boolean => startOn <= validOn && (isNullish(endOn) || endOn >= validOn);

export const contractsFromRates = ({
  rates,
  validOn,
}: {
  rates: ContributionRateSummary[];
  validOn: Date;
}): Contract[] => {
  const organizationRates = rates.flatMap((summary) =>
    summary.type === ContributionRateType.ORGANIZATION ? [summary.rate] : [],
  );

  return organizationRates
    .filter(
      (rate, index) =>
        organizationRates.findIndex((other) => contractKey(other) === contractKey(rate)) === index,
    )
    .map((rate) => ({
      key: contractKey(rate),
      contribution: rate.contribution,
      code: rate.code,
      rateId: rate.id,
      rates: organizationRates.filter(
        (other) =>
          contractKey(other) === contractKey(rate) && isRateValidOn({ rate: other, validOn }),
      ),
    }))
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );
};
