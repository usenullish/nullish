import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { IndividualContributionAmountsService } from "~/lib/services/employments+individual-contribution-amounts.services";

export class IndividualContributionAmountsServer extends ServerLoader {
  #service = IndividualContributionAmountsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): IndividualContributionAmountsServer {
    return new IndividualContributionAmountsServer({
      context: "employments+individual-contribution-amounts",
    });
  }

  async listIndividualContributionAmountsByEmploymentId({
    args,
    employmentId,
  }: {
    args: LoaderFunctionArgs;
  } & ApiWithEmploymentIdArgs): Promise<
    Option<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountsResponse"]
    >
  > {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the individual contribution amounts of the employment",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema:
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsFiltersQuerySchema,
      loaderWithIdFn: async ({ id: _employeeId, ...params }) =>
        await this.#service.list({ ...params, employmentId }),
    });
  }

  async getIndividualContributionAmount(
    args: LoaderFunctionArgs,
  ): Promise<
    Option<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountResponse"]
    >
  > {
    const amountId = args.params["amount-id"];

    if (isEmptyString(amountId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the individual contribution amount",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: amountId }),
    });
  }
}
