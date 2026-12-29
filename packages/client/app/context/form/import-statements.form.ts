import type { FormAction } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { BankRelationsService } from "~/lib/services/bank-relations.services";
import type { ApiBankRelationsWritableArgs } from "~/lib/api/_bank-relations";

type ImportStatementsResponse = Api["BankRelations"]["Client"]["ImportStatementsResponse"];

export const buildUseImportStatementsAction = ({
  bankRelationId,
}: ApiBankRelationsWritableArgs): FormAction<ImportStatementsResponse> => {
  const useImportStatementsAction: FormAction<ImportStatementsResponse> = async ({
    formData,
    context,
  }) => {
    const { file } = ApiSchema.BankRelationsStatementsImport.ImportStatementsRequestSchema.parse({
      file: formData.get("file"),
    });

    const result = await BankRelationsService.create().importStatements({
      bankRelationId,
      file,
      streamId: context?.streamId,
    });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useImportStatementsAction;
};
