import type { Api } from "@usenullish/nullish-schema/server";
import type { LoaderFunctionArgs } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { OrganizationContribution } from "@usenullish/nullish-schema/db";
import { InsuranceSummariesServer } from "~/context/server/insurance-summaries.server";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
import { insuranceKey } from "~/context/loaders/employment.loader.server";
import type { InsuranceWithRates } from "~/context/form/update-insurances.form";

type ContributionRateSummary =
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"];
type OrganizationContributionRate = InsuranceWithRates["rates"][number];

const VALID_ON_KEY = "validOn";

const CONTRIBUTIONS_ORDER = Object.values(OrganizationContribution);

const isRateValidOn = ({
  rate: { startOn, endOn },
  validOn,
}: {
  rate: OrganizationContributionRate;
  validOn: Date;
}): boolean => startOn <= validOn && (isNullish(endOn) || endOn >= validOn);

const insurancesFromRates = ({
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

export const loadInsurances = async (args: LoaderFunctionArgs) => {
  const url = new URL(args.request.url);

  // TODO: this assignation should not happen in the loader same in orgs.$org-id.payroll.settings.contributions.tsx
  const validOn = url.searchParams.get(VALID_ON_KEY) ?? `${new Date().getFullYear()}-01-01`;

  url.searchParams.set(VALID_ON_KEY, validOn);

  const [summaries, rates] = await Promise.all([
    InsuranceSummariesServer.create().listInsuranceSummaries({
      ...args,
      request: new Request(url, args.request),
    }),
    ContributionRateSummariesServer.create().listAll(args),
  ]);

  const insurances = insurancesFromRates({ rates: rates?.data ?? [], validOn: new Date(validOn) });

  return { summaries, insurances, validOn };
};
