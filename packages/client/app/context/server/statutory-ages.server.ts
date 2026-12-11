import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { StatutoryAgesService } from "~/lib/services/statutory-ages.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class StatutoryAgesServer extends ServerLoader {
  #service = StatutoryAgesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): StatutoryAgesServer {
    return new StatutoryAgesServer({ context: "statutory-ages" });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["StatutoryAges"]["Client"]["GetStatutoryAgesResponse"]>> {
    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the statutory ages",
      loaderFn: this.#service.listAll,
    });
  }
}
