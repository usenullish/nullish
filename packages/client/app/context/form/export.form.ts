import { ExportsService } from "~/lib/services/exports.services";
import type { FormAction } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";

export const buildUseExportAction = ({
  organizationId,
}: {
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}): FormAction<Api["Exports"]["Client"]["GenerateExportResponse"]> => {
  const useAction: FormAction<Api["Exports"]["Client"]["GenerateExportResponse"]> = async () => {
    const result = await ExportsService.create().generate({ orgId: organizationId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useAction;
};
