import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipOrganizationContributionsService } from "~/lib/services/payslip-organization-contributions.services";

export class PayslipOrganizationContributionsServer extends ServerLoader {
  #service = PayslipOrganizationContributionsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipOrganizationContributionsServer {
    return new PayslipOrganizationContributionsServer({
      context: "payslip-organization-contributions",
    });
  }

  async getPayslipOrganizationContribution(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["PayslipOrganizationContributions"]["Client"]["GetPayslipOrganizationContributionResponse"]
    >
  > {
    const contributionId = args.params["contribution-id"];

    if (isEmptyString(contributionId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg:
        "Unexpected error while loading the organization contribution of the payslip",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: contributionId }),
    });
  }
}
