import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { LineSummariesService } from "~/lib/services/invoices+line-summaries.services";

export class LineSummariesServer extends ServerLoader {
  #service = LineSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): LineSummariesServer {
    return new LineSummariesServer({ context: "invoice+line-summaries" });
  }

  async listLineSummariesByInvoiceId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["InvoicesLineSummaries"]["Client"]["GetLineSummariesResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the lines of the invoice",
        missingId: "Missing invoice ID",
      },
      defaultSort: { field: "createdAt", direction: "asc" },
      filtersSchema: ApiSchema.LineSummaries.GetLineSummariesFiltersQuerySchema,
      loaderWithIdFn: this.#service.list,
    });
  }
}
