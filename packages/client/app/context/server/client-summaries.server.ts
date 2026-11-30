import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { ClientSummariesService } from "~/lib/services/client-summaries.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class ClientSummariesServer extends ServerLoader {
  #service = ClientSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): ClientSummariesServer {
    return new ClientSummariesServer({ context: "client-summaries" });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["ClientSummaries"]["Client"]["GetClientSummariesResponse"]>> {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the clients",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }
}
