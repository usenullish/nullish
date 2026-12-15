import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipStatutoryContributionsService } from "~/lib/services/payslip-statutory-contributions.services";

export class PayslipStatutoryContributionsServer extends ServerLoader {
  #service = PayslipStatutoryContributionsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipStatutoryContributionsServer {
    return new PayslipStatutoryContributionsServer({
      context: "payslip-statutory-contributions",
    });
  }

  async getPayslipStatutoryContribution(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["PayslipStatutoryContributions"]["Client"]["GetPayslipStatutoryContributionResponse"]
    >
  > {
    const contributionId = args.params["contribution-id"];

    if (isEmptyString(contributionId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the statutory contribution of the payslip",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: contributionId }),
    });
  }
}
