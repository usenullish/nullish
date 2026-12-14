import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { InsuranceSummariesService } from "~/lib/services/insurance-summaries.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class InsuranceSummariesServer extends ServerLoader {
  #service = InsuranceSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): InsuranceSummariesServer {
    return new InsuranceSummariesServer({ context: "insurance-summaries" });
  }

  async listInsuranceSummaries({
    args,
    validOn,
  }: {
    args: LoaderFunctionArgs;
    validOn: NonNullable<
      Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesFilters"]["validOn"]
    >;
  }): Promise<Option<Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the insurances",
      defaultSort: { field: "lastName", direction: "asc" },
      filtersSchema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: (params) =>
        this.#service.list({ ...params, filters: { ...params.filters, validOn } }),
    });
  }
}
