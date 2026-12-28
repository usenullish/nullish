import type { FormAction } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";
import { parseExchangeRates } from "~/context/form/batch-exchange-rates.form";

type DraftPayslipsResponse = Api["BatchesDrafts"]["Client"]["DraftPayslipsResponse"];

export const buildUseAddMissingPayslipsAction = ({
  batchId,
}: {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}): FormAction<DraftPayslipsResponse> => {
  const useAddMissingPayslipsAction: FormAction<DraftPayslipsResponse> = async ({ formData }) => {
    const exchangeRates = parseExchangeRates({ formData });

    const result = await BatchesService.create().addMissing({ batchId, exchangeRates });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useAddMissingPayslipsAction;
};
