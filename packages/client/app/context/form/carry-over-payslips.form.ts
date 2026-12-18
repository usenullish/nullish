import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Result } from "@usenullish/nullish-common";
import { BatchesService } from "~/lib/services/batches.services";

interface SubmitPayslipsArgs {
  formData: FormData;
  batchId: Api["Batches"]["Client"]["Batch"]["id"];
}

export const buildUseCarryOverPayslipsAction = ({
  batchId,
}: Pick<SubmitPayslipsArgs, "batchId">): UseActionStateFn => {
  const useCarryOverPayslipsAction: UseActionStateFn = async (_prevState, formData) => {
    const result = await submitCarryOverPayslips({ formData, batchId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useCarryOverPayslipsAction;
};

const submitCarryOverPayslips = async ({
  formData,
  batchId,
}: SubmitPayslipsArgs): Promise<
  Result<Api["BatchesCarryOver"]["Client"]["CarryOverPayslipsResponse"]>
> => {
  const carryOver = ApiSchema.BatchesCarryOver.CarryOverPayslipsRequestSchema.parse({
    payslipIds: formData.getAll("payslipIds"),
    status: formData.get("status"),
  });

  return await BatchesService.create().carryOver({ batchId, carryOver });
};
