import type { UseActionStateFn } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { BankRelationsService } from "~/lib/services/bank-relations.services";
import type { ApiBankRelationsWritableArgs } from "~/lib/api/_bank-relations";

export type PreviewedStatements = {
  file: Api["BankRelations"]["Client"]["PreviewStatementsBody"]["file"];
  preview: Api["BankRelations"]["Client"]["PreviewStatementsResponse"];
};

export const buildUsePreviewStatementsAction = ({
  bankRelationId,
}: ApiBankRelationsWritableArgs): UseActionStateFn<PreviewedStatements> => {
  const usePreviewStatementsAction: UseActionStateFn<PreviewedStatements> = async (
    _prevState,
    formData,
  ) => {
    const { file } = ApiSchema.BankRelationsStatementsPreview.PreviewStatementsRequestSchema.parse({
      file: formData.get("file"),
    });

    const result = await BankRelationsService.create().previewStatements({ bankRelationId, file });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: { file, preview: result.result } };
  };

  return usePreviewStatementsAction;
};
