import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipSummariesService } from "~/lib/services/batches+payslip-summaries.services";
import { PAY_PAYSLIPS_PAGINATION } from "~/context/constants/payslips.constants";

export class PayslipSummariesServer extends ServerLoader {
  #service = PayslipSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipSummariesServer {
    return new PayslipSummariesServer({ context: "batches+payslip-summaries" });
  }

  async listPayslipSummariesByBatchId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["PayslipSummaries"]["Client"]["GetPayslipSummariesResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the payslips of the batch",
        missingId: "Missing batch ID",
      },
      defaultSort: { field: "createdAt", direction: "asc" },
      loaderWithIdFn: this.#service.list,
    });
  }

  async listPayslipSummariesToPayByBatchId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["PayslipSummaries"]["Client"]["GetPayslipSummariesResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the payslips of the batch",
        missingId: "Missing batch ID",
      },
      defaultSort: { field: "createdAt", direction: "asc" },
      defaultLimit: PAY_PAYSLIPS_PAGINATION,
      loaderWithIdFn: this.#service.list,
    });
  }

  async getPayslipSummary(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["PayslipSummaries"]["Client"]["GetPayslipSummaryResponse"]>> {
    const payslipId = args.params["payslip-id"];

    if (isEmptyString(payslipId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the payslip",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: payslipId }),
    });
  }
}
