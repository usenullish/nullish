import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipContributionType } from "@usenullish/nullish-schema/db";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useWageTypeName } from "~/kit/data/wage-types.hooks";

type PayslipLineContributionSummary =
  Api["PayslipLineContributionSummaries"]["Client"]["PayslipLineContributionSummary"];

export const usePayslipLineContributionLabel = ({
  wageTypes,
}: {
  wageTypes: WageTypeSummary[];
}): ((
  summary: Pick<PayslipLineContributionSummary, "wageTypeId" | "contributionType" | "contribution">,
) => string) => {
  const { i18n } = useI18n();
  const wageTypeName = useWageTypeName();

  const labels: Record<PayslipContributionType, Record<string, string>> = {
    [PayslipContributionType.STATUTORY]: i18n.lexicon.payroll.contributions,
    [PayslipContributionType.ORGANIZATION]: i18n.lexicon.payroll.contributions,
    [PayslipContributionType.INDIVIDUAL]: {},
    [PayslipContributionType.ADMIN_COST]: {},
  };

  const fallbacks: Record<PayslipContributionType, string> = {
    [PayslipContributionType.STATUTORY]: "",
    [PayslipContributionType.ORGANIZATION]: "",
    [PayslipContributionType.INDIVIDUAL]: i18n.lexicon.payroll.contributions.occupational_pension,
    [PayslipContributionType.ADMIN_COST]: i18n.admin_costs.text.admin_costs,
  };

  return ({ wageTypeId, contributionType, contribution }) => {
    if (nonNullish(contributionType)) {
      return labels[contributionType][contribution ?? ""] ?? fallbacks[contributionType];
    }

    const summary = wageTypes.find(({ wageType: { id } }) => id === wageTypeId);

    return nonNullish(summary) ? wageTypeName(summary.wageType) : "";
  };
};
