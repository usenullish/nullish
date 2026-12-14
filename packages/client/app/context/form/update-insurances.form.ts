import type { FormState, UseActionStateFn } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { InsuranceAction } from "@usenullish/nullish-schema/services";
import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import type { ContributionRateType } from "@usenullish/nullish-schema/composites";
import type { Insurance } from "~/context/form/new-insurance.form";
import { InsurancesService } from "~/lib/services/insurances+update.services";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type UpdateInsurancesBody = Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];
type Contribution = InsuranceSummary["contributions"][number];
type OrganizationContributionRate = Extract<
  Api["ContributionRateSummaries"]["Client"]["ContributionRateSummary"],
  { type: ContributionRateType.ORGANIZATION }
>["rate"];

export type InsuranceWithRates = Insurance & {
  rateId: OrganizationContributionRate["id"];
  rates: OrganizationContributionRate[];
};

export const isContributionOf = ({
  contribution,
  insurance,
}: {
  contribution: Contribution;
  insurance: Pick<Insurance, "contribution" | "code">;
}): boolean =>
  contribution.contribution === insurance.contribution && contribution.code === insurance.code;

const submit = async (insurances: UpdateInsurancesBody["insurances"]): Promise<FormState> => {
  if (!isArrayAtLeastOne(insurances)) {
    return { name: "ready" as const, result: undefined };
  }

  const result = await InsurancesService.create().update({ values: { insurances } });

  if (result.status === "error") {
    return { name: "error" as const, err: result.err };
  }

  return { name: "ready" as const, result: undefined };
};

export const buildUseInsureSelectionAction = ({
  insurances,
  summaries,
}: {
  insurances: InsuranceWithRates[];
  summaries: InsuranceSummary[];
}): UseActionStateFn => {
  const useInsureSelectionAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get("insurance")?.toString();

    const insurance = insurances.find(({ key }) => key === selected);

    if (insurance === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    return await submit(
      summaries
        .filter(({ contributions }) =>
          contributions.every((contribution) => !isContributionOf({ contribution, insurance })),
        )
        .map(({ employment }) => ({
          action: InsuranceAction.INSURE,
          employmentId: employment.id,
          organizationContributionRateId: insurance.rateId,
        })),
    );
  };

  return useInsureSelectionAction;
};

export const buildUseRemoveSelectionAction = ({
  insurances,
  summaries,
}: {
  insurances: InsuranceWithRates[];
  summaries: InsuranceSummary[];
}): UseActionStateFn => {
  const useRemoveSelectionAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get("insurance")?.toString();

    const insurance = insurances.find(({ key }) => key === selected);

    if (insurance === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    return await submit(
      summaries
        .flatMap(({ contributions }) => contributions)
        .filter((contribution) => isContributionOf({ contribution, insurance }))
        .map(({ id }) => ({
          action: InsuranceAction.REMOVE,
          employmentContributionId: id,
        })),
    );
  };

  return useRemoveSelectionAction;
};
