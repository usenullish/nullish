import type { UseActionStateFn } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { isArrayAtLeastOne } from "@usenullish/nullish-common";
import type { Contract } from "~/context/loaders/contracts";
import { InsurancesService } from "~/lib/services/insurances+update.services";

type UpdateInsurancesBody = Api["InsurancesUpdate"]["Client"]["UpdateInsurancesBody"];

export const buildUseUpdateInsurancesAction = ({
  contracts,
  insurancesFor,
}: {
  contracts: Contract[];
  insurancesFor: (contract: Contract) => UpdateInsurancesBody["insurances"];
}): UseActionStateFn => {
  const useUpdateInsurancesAction: UseActionStateFn = async (_prevState, formData) => {
    const selected = formData.get("insurance")?.toString();

    const contract = contracts.find(({ key }) => key === selected);

    if (contract === undefined) {
      return { name: "error" as const, err: new Error("Unknown insurance") };
    }

    const insurances = insurancesFor(contract);

    if (!isArrayAtLeastOne(insurances)) {
      return { name: "ready" as const, result: undefined };
    }

    const result = await InsurancesService.create().update({ values: { insurances } });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useUpdateInsurancesAction;
};
