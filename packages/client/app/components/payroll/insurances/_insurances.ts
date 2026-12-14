import type { Api } from "@usenullish/nullish-schema/server";
import { isNullish } from "@usenullish/nullish-common";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import {
  insuranceKey,
  insurancesFromRates,
} from "~/components/payroll/employees/insurances/_insurances";
import type { InsuranceWithRates } from "~/context/form/update-insurances.form";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];
type OrganizationContributionRate = InsuranceWithRates["rates"][number];

const isRateValidOn = ({
  rate: { startOn, endOn },
  validOn,
}: {
  rate: OrganizationContributionRate;
  validOn: Date;
}): boolean => startOn <= validOn && (isNullish(endOn) || endOn >= validOn);

export const insurancesWithRatesFromRates = ({
  rates,
  validOn,
}: {
  rates: ContributionRateSummary[];
  validOn: Date;
}): InsuranceWithRates[] => {
  const organizationRates = rates.flatMap((summary) =>
    summary.type === ContributionRateType.ORGANIZATION ? [summary.rate] : [],
  );

  return insurancesFromRates(rates).flatMap((insurance) => {
    const [rate, ...others] = organizationRates.filter(
      (organizationRate) => insuranceKey(organizationRate) === insurance.key,
    );

    if (isNullish(rate)) {
      return [];
    }

    return [
      {
        ...insurance,
        rateId: rate.id,
        rates: [rate, ...others].filter((validRate) => isRateValidOn({ rate: validRate, validOn })),
      },
    ];
  });
};
