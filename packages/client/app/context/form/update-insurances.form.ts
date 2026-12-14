import type { FormState, UseActionStateFn } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { InsuranceAction } from "@usenullish/nullish-schema/services";
import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import { type Contract, contractKey } from "~/context/loaders/contracts";
import { InsurancesService } from "~/lib/services/insurances+update.services";

type InsuranceSummary = Api["InsuranceSummaries"]["Client"]["InsuranceSummary"];
type UpdateInsurancesBody = Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];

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
  contracts,
  summaries,
}: {
  contracts: Contract[];
  summaries: InsuranceSummary[];
}): UseActionStateFn => {
  const useInsureSelectionAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get("insurance")?.toString();

    const contract = contracts.find(({ key }) => key === selected);

    if (contract === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    return await submit(
      summaries
        .filter(({ contributions }) =>
          contributions.every((contribution) => contractKey(contribution) !== contract.key),
        )
        .map(({ employment }) => ({
          action: InsuranceAction.INSURE,
          employmentId: employment.id,
          organizationContributionRateId: contract.rateId,
        })),
    );
  };

  return useInsureSelectionAction;
};

export const buildUseRemoveSelectionAction = ({
  summaries,
}: {
  summaries: InsuranceSummary[];
}): UseActionStateFn => {
  const useRemoveSelectionAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get("insurance")?.toString();

    return await submit(
      summaries
        .flatMap(({ contributions }) => contributions)
        .filter((contribution) => contractKey(contribution) === selected)
        .map(({ id }) => ({
          action: InsuranceAction.REMOVE,
          employmentContributionId: id,
        })),
    );
  };

  return useRemoveSelectionAction;
};
