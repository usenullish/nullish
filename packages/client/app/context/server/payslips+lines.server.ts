import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipLinesService } from "~/lib/services/payslips+lines.services";

export class PayslipLinesServer extends ServerLoader {
  #service = PayslipLinesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipLinesServer {
    return new PayslipLinesServer({ context: "payslips+lines" });
  }

  async listLinesByPayslipId(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["PayslipLines"]["Client"]["GetPayslipLinesResponse"]>> {
    const payslipId = args.params["payslip-id"];

    if (isEmptyString(payslipId)) {
      return undefined;
    }

    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the lines of the payslip",
        missingId: "Missing batch ID",
      },
      defaultSort: { field: "createdAt", direction: "asc" },
      loaderWithIdFn: async ({ id: _batchId, ...params }) =>
        await this.#service.list({ ...params, payslipId }),
    });
  }
}
