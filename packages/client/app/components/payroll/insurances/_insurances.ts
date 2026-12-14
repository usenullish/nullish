import type { Api } from "@usenullish/nullish-schema/server";
import { isNullish } from "@usenullish/nullish-common";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import type { Insurance } from "~/context/form/new-insurance.form";
import type { InsuranceWithRates } from "~/context/form/update-insurances.form";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];
type OrganizationContributionRate = InsuranceWithRates["rates"][number];

const insuranceKey = ({ contribution, code }: Pick<Insurance, "contribution" | "code">): string =>
  `${contribution}:${code ?? ""}`;

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

const isRateValidOn = ({
  rate: { startOn, endOn },
  validOn,
}: {
  rate: OrganizationContributionRate;
  validOn: Date;
}): boolean => startOn <= validOn && (isNullish(endOn) || endOn >= validOn);

export const insurancesFromRates = ({
  rates,
  validOn,
}: {
  rates: ContributionRateSummary[];
  validOn: Date;
}): InsuranceWithRates[] => {
  const organizationRates = rates.flatMap((summary) =>
    summary.type === ContributionRateType.ORGANIZATION ? [summary.rate] : [],
  );

  return organizationRates
    .filter(
      (rate, index) =>
        organizationRates.findIndex((other) => insuranceKey(other) === insuranceKey(rate)) ===
        index,
    )
    .map((rate) => ({
      key: insuranceKey(rate),
      contribution: rate.contribution,
      code: rate.code,
      rateId: rate.id,
      rates: organizationRates.filter(
        (other) =>
          insuranceKey(other) === insuranceKey(rate) && isRateValidOn({ rate: other, validOn }),
      ),
    }))
    .toSorted(
      (a, b) =>
        CONTRIBUTIONS_ORDER.indexOf(a.contribution) - CONTRIBUTIONS_ORDER.indexOf(b.contribution) ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );
};
