import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { ContributionRateSummariesService } from "~/lib/services/contribution-rate-summaries.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { StatutoryContribution } from "@usenullish/nullish-schema/db";
import type { Option } from "@usenullish/nullish-common";

export class ContributionRateSummariesServer extends ServerLoader {
  #service = ContributionRateSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): ContributionRateSummariesServer {
    return new ContributionRateSummariesServer({ context: "contribution-rate-summaries" });
  }

  async listContributionRateSummaries(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["ContributionRateSummaries"]["Client"]["GetContributionRateSummariesResponse"]>
  > {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the contribution rates",
      defaultSort: { field: "contribution", direction: "asc" },
      filtersSchema:
        ApiSchema.ContributionRateSummaries.GetContributionRateSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: ({ query, ...rest }) =>
        this.#service.list({ ...rest, query: { ...query, count: { mode: "exact" } } }),
    });
  }

  async listUnemploymentInsuranceRateSummaries(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["ContributionRateSummaries"]["Client"]["GetContributionRateSummariesResponse"]>
  > {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the unemployment insurance rates",
      defaultSort: { field: "startOn", direction: "asc" },
      loaderWithOrgIdFn: async (params) =>
        await this.#service.list({
          ...params,
          filters: {
            contribution: StatutoryContribution.UNEMPLOYMENT_INSURANCE,
            endsFrom: new Date(),
          },
        }),
    });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["ContributionRateSummaries"]["Client"]["GetContributionRateSummariesResponse"]>
  > {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the contribution rates",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }
}
