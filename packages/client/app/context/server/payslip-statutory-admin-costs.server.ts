import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import type { Api } from "@usenullish/nullish-schema/server";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PayslipStatutoryAdminCostsService } from "~/lib/services/payslip-statutory-admin-costs.services";

export class PayslipStatutoryAdminCostsServer extends ServerLoader {
  #service = PayslipStatutoryAdminCostsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PayslipStatutoryAdminCostsServer {
    return new PayslipStatutoryAdminCostsServer({
      context: "payslip-statutory-admin-costs",
    });
  }

  async getPayslipStatutoryAdminCost(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<Api["PayslipStatutoryAdminCosts"]["Client"]["GetPayslipStatutoryAdminCostResponse"]>
  > {
    const adminCostId = args.params["admin-cost-id"];

    if (isEmptyString(adminCostId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the admin costs of the payslip",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: adminCostId }),
    });
  }
}
