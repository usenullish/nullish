import type { Result } from "@usenullish/nullish-common";
import type { ActionContext, FormAction } from "~/context/form/form";

export const buildUseDeleteRecordAction = ({
  delete: deleteRecord,
}: {
  delete: (context?: ActionContext) => Promise<Result<void>>;
}): FormAction => {
  const useDeleteRecordAction: FormAction = async ({ context }) => {
    const result = await deleteRecord(context);

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useDeleteRecordAction;
};
