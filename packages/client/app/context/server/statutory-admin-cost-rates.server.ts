import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { StatutoryAdminCostRatesService } from "~/lib/services/statutory-admin-cost-rates.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class StatutoryAdminCostRatesServer extends ServerLoader {
  #service = StatutoryAdminCostRatesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): StatutoryAdminCostRatesServer {
    return new StatutoryAdminCostRatesServer({
      context: "statutory-admin-cost-rates",
    });
  }

  async getStatutoryAdminCostRate(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["StatutoryAdminCostRates"]["Client"]["GetStatutoryAdminCostRateResponse"]>
  > {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the admin cost rate",
        missingId: "Missing admin cost rate ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
