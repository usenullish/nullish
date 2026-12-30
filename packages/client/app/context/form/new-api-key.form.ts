import type { FormAction } from "~/context/form/form";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { ApiKeyAction, ApiKeyResource } from "@usenullish/nullish-schema/auth";
import { type Result } from "@usenullish/nullish-common";
import * as z from "zod";
import { UserApiKeysService } from "~/lib/services/user+api-keys.services";

type CreatedApiKey = Api["UserApiKeys"]["Client"]["CreateApiKeyResponse"];

export const buildUseNewApiKeyAction = ({
  apiKey,
}: {
  apiKey: FormData;
}): FormAction<CreatedApiKey> => {
  const useNewApiKeyAction: FormAction<CreatedApiKey> = async ({ formData }) => {
    const result = await submitApiKey({ apiKey, formData });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useNewApiKeyAction;
};

const FormCreateApiKeySchema = ApiSchema.UserApiKeys.CreateApiKeyRequestSchema.omit({
  permissions: true,
}).extend({
  expiresInDays: z.coerce
    .number()
    .pipe(ApiSchema.UserApiKeys.CreateApiKeyRequestSchema.shape.expiresInDays),
  resource: z.enum(ApiKeyResource),
  access: z.enum(ApiKeyAction),
});

const submitApiKey = async ({
  apiKey,
  formData,
}: {
  apiKey: FormData;
  formData: FormData;
}): Promise<Result<CreatedApiKey>> => {
  const { resource, access, ...values } = FormCreateApiKeySchema.parse({
    name: apiKey.get("name"),
    expiresInDays: apiKey.get("expiresInDays"),
    resource: apiKey.get("resource"),
    access: apiKey.get("access"),
    password: formData.get("password"),
  });

  const permissions: Api["UserApiKeys"]["Client"]["CreateApiKeyBody"]["permissions"] = {
    [resource]:
      access === ApiKeyAction.WRITE ? [ApiKeyAction.READ, ApiKeyAction.WRITE] : [ApiKeyAction.READ],
  };

  return await UserApiKeysService.create().submit({ apiKey: { ...values, permissions } });
};
