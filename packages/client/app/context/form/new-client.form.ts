import { type Result, withHttps, withoutSpaces } from "@usenullish/nullish-common";
import { ClientsService } from "~/lib/services/clients.services";
import type { FormAction } from "~/context/form/form";
import type { ApiStreamArgs } from "~/lib/api/_api.browser";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { readClientFormFields } from "~/context/form/_client.form";

interface SubmitClientArgs extends ApiStreamArgs {
  formData: FormData;
  organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
}

type CreatedClient = Api["Clients"]["Client"]["CreateClientResponse"];

export const buildUseNewClientAction = ({
  organizationId,
}: Pick<SubmitClientArgs, "organizationId">): FormAction<CreatedClient> => {
  const useNewClientAction: FormAction<CreatedClient> = async ({ formData, context }) => {
    const result = await submitClient({ formData, organizationId, streamId: context?.streamId });

    if (result.status === "error") {
      return { name: "error" as const, err: result.err };
    }

    return { name: "ready" as const, result: result.result };
  };

  return useNewClientAction;
};

const FormCreateClientSchema = ApiSchema.Clients.CreateClientRequestSchema.extend({
  phone: withoutSpaces(ApiSchema.Clients.CreateClientRequestSchema.shape.phone),
  website: withHttps(ApiSchema.Clients.CreateClientRequestSchema.shape.website),
});

const submitClient = async ({
  formData,
  organizationId,
  streamId,
}: SubmitClientArgs): Promise<Result<CreatedClient>> => {
  const client = FormCreateClientSchema.parse(readClientFormFields({ formData }));

  return await ClientsService.create().submit({ organizationId, client, streamId });
};
