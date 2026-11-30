import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { ClientBillingSettingsService } from "~/lib/services/clients+billing+settings.services";

export class ClientBillingSettingsServer extends ServerLoader {
  #service = ClientBillingSettingsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): ClientBillingSettingsServer {
    return new ClientBillingSettingsServer({ context: "clients+billing+settings" });
  }

  async listClientBillingSettings(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["ClientBillingSettings"]["Client"]["GetClientBillingSettingsResponse"]>> {
    return await this._loadWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the billing settings of the client",
        missingId: "Missing client ID",
      },
      loaderWithIdFn: async (params) =>
        await this.#service.list({
          ...params,
          query: {
            pagination: { limit: 1, offset: 0 },
            sort: { field: "createdAt", direction: "asc" },
          },
        }),
    });
  }
}
