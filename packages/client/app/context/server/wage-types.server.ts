import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { WageTypesService } from "~/lib/services/wage-types.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class WageTypesServer extends ServerLoader {
  #service = WageTypesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): WageTypesServer {
    return new WageTypesServer({
      context: "wage-types",
    });
  }

  async getWageType(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WageTypes"]["Client"]["GetWageTypeResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the wage type",
        missingId: "Missing wage type ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
