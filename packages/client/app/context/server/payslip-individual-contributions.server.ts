import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipIndividualContributionsService } from "~/lib/services/payslip-individual-contributions.services";

export class PayslipIndividualContributionsServer extends ServerLoader {
  #service = PayslipIndividualContributionsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipIndividualContributionsServer {
    return new PayslipIndividualContributionsServer({
      context: "payslip-individual-contributions",
    });
  }

  async getPayslipIndividualContribution(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["PayslipIndividualContributions"]["Client"]["GetPayslipIndividualContributionResponse"]
    >
  > {
    const contributionId = args.params["contribution-id"];

    if (isEmptyString(contributionId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the individual contribution of the payslip",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: contributionId }),
    });
  }
}
