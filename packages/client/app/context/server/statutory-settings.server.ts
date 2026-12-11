import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { StatutorySettingsService } from "~/lib/services/statutory-settings.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class StatutorySettingsServer extends ServerLoader {
  #service = StatutorySettingsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): StatutorySettingsServer {
    return new StatutorySettingsServer({ context: "statutory-settings" });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["StatutorySettings"]["Client"]["GetStatutorySettingsResponse"]>> {
    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the statutory settings",
      loaderFn: this.#service.listAll,
    });
  }
}
