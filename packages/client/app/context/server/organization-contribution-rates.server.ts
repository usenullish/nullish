import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { OrganizationContributionRatesService } from "~/lib/services/organization-contribution-rates.services";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class OrganizationContributionRatesServer extends ServerLoader {
  #service = OrganizationContributionRatesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): OrganizationContributionRatesServer {
    return new OrganizationContributionRatesServer({
      context: "organization-contribution-rates",
    });
  }

  async getOrganizationContributionRate(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["OrganizationContributionRates"]["Client"]["GetOrganizationContributionRateResponse"]
    >
  > {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the contribution rate",
        missingId: "Missing contribution rate ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
