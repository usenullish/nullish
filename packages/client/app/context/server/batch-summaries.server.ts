import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { BatchSummariesService } from "~/lib/services/batch-summaries.services";

export class BatchSummariesServer extends ServerLoader {
  #service = BatchSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): BatchSummariesServer {
    return new BatchSummariesServer({ context: "batch-summaries" });
  }

  async listBatchSummaries(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["BatchSummaries"]["Client"]["GetBatchSummariesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the payroll batches",
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema: ApiSchema.BatchSummaries.GetBatchSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: this.#service.list,
    });
  }

  async getBatchSummary(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["BatchSummaries"]["Client"]["GetBatchSummaryResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the payroll batch",
        missingId: "Missing batch ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
