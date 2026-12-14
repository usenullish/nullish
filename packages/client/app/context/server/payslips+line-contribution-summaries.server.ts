import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipLineContributionSummariesService } from "~/lib/services/payslips+line-contribution-summaries.services";

export class PayslipLineContributionSummariesServer extends ServerLoader {
  #service = PayslipLineContributionSummariesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipLineContributionSummariesServer {
    return new PayslipLineContributionSummariesServer({
      context: "payslips+line-contribution-summaries",
    });
  }

  async listLineContributionSummariesByPayslipId(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["PayslipLineContributionSummaries"]["Client"]["GetPayslipLineContributionSummariesResponse"]
    >
  > {
    const payslipId = args.params["payslip-id"];

    if (isEmptyString(payslipId)) {
      return undefined;
    }

    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the lines and contributions of the payslip",
        missingId: "Missing batch ID",
      },
      defaultSort: { field: "type", direction: "desc" },
      filtersSchema:
        ApiSchema.PayslipLineContributionSummaries
          .GetPayslipLineContributionSummariesFiltersQuerySchema,
      loaderWithIdFn: async ({ id: _batchId, ...params }) =>
        await this.#service.list({ ...params, payslipId }),
    });
  }
}
