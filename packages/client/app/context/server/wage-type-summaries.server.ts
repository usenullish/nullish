import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { WageTypeSummariesService } from "~/lib/services/wage-type-summaries.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class WageTypeSummariesServer extends ServerLoader {
  #service = WageTypeSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): WageTypeSummariesServer {
    return new WageTypeSummariesServer({ context: "wage-type-summaries" });
  }

  async listWageTypeSummaries(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WageTypeSummaries"]["Client"]["GetWageTypeSummariesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the wage types",
      defaultSort: { field: "code", direction: "asc" },
      filtersSchema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: ({ query, ...rest }) =>
        this.#service.list({ ...rest, query: { ...query, count: { mode: "exact" } } }),
    });
  }

  async listAll(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["WageTypeSummaries"]["Client"]["GetWageTypeSummariesResponse"]>> {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the wage types",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }
}
