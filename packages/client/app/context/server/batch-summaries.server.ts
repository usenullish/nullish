import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { BatchStatus } from "@usenullish/nullish-schema/db";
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
    return await this.#listBatchSummaries({ args });
  }

  async listDraftBatchSummaries(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["BatchSummaries"]["Client"]["GetBatchSummariesResponse"]>> {
    return await this.#listBatchSummaries({ args, filters: { status: BatchStatus.DRAFT } });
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

  async #listBatchSummaries({
    args,
    filters,
  }: {
    args: LoaderFunctionArgs;
    filters?: Api["BatchSummaries"]["Client"]["GetBatchSummariesFilters"];
  }): Promise<Option<Api["BatchSummaries"]["Client"]["GetBatchSummariesResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the payroll batches",
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema: ApiSchema.BatchSummaries.GetBatchSummariesFiltersQuerySchema,
      loaderWithOrgIdFn: async ({ query, ...params }) =>
        await this.#service.list({
          ...params,
          query: { ...query, count: { mode: "exact" } },
          filters: {
            ...params.filters,
            year: params.filters?.year ?? new Date().getFullYear(),
            ...filters,
          },
        }),
    });
  }
}
