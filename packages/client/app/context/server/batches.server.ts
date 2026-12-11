import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { BatchesService } from "~/lib/services/batches.services";

export class BatchesServer extends ServerLoader {
  #service = BatchesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): BatchesServer {
    return new BatchesServer({ context: "batches" });
  }

  async listAllBatches(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Batches"]["Client"]["GetBatchesResponse"]>> {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the payroll batches",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }
}
