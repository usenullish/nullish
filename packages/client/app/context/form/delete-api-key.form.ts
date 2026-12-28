import type { FormAction } from "~/context/form/form";
import type { Api } from "@usenullish/nullish-schema/server";
import { UserApiKeysService } from "~/lib/services/user+api-keys.services";

export const buildUseDeleteApiKeyAction = ({
  apiKeyId,
}: {
  apiKeyId: Api["UserApiKeys"]["Client"]["ApiKey"]["id"];
}): FormAction => {
  const useDeleteApiKeyAction: FormAction = async () => {
    const result = await UserApiKeysService.create().delete({ apiKeyId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: undefined };
  };

  return useDeleteApiKeyAction;
};
