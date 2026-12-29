import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { EmployeeSummariesService } from "~/lib/services/employee-summaries.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class EmployeeSummariesServer extends ServerLoader {
  #service = EmployeeSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): EmployeeSummariesServer {
    return new EmployeeSummariesServer({ context: "employee-summaries" });
  }

  async listEmployeeSummaries(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["EmployeeSummaries"]["Client"]["GetEmployeeSummariesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the employees",
      defaultSort: { field: "lastName", direction: "asc" },
      filtersSchema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: ({ query, ...rest }) =>
        this.#service.list({ ...rest, query: { ...query, count: { mode: "exact" } } }),
    });
  }
}
