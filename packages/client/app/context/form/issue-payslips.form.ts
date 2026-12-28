import type { FormAction } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchesService } from "~/lib/services/batches.services";

type IssuePayslipsResponse = Api["BatchesIssue"]["Client"]["IssuePayslipsResponse"];

export const buildUseIssuePayslipsAction = ({
  batchId,
}: {
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}): FormAction<IssuePayslipsResponse> => {
  const useIssuePayslipsAction: FormAction<IssuePayslipsResponse> = async () => {
    const result = await BatchesService.create().issue({ batchId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useIssuePayslipsAction;
};
