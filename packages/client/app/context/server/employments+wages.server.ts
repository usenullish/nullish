import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { WagesService } from "~/lib/services/employments+wages.services";

export class WagesServer extends ServerLoader {
  #service = WagesService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): WagesServer {
    return new WagesServer({
      context: "employments+wages",
    });
  }

  async listWagesByEmploymentId({
    args,
    employmentId,
  }: {
    args: LoaderFunctionArgs;
  } & ApiWithEmploymentIdArgs): Promise<Option<Api["Wages"]["Client"]["GetWagesResponse"]>> {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the wages of the employment",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema: ApiSchema.Wages.GetWagesFiltersQuerySchema,
      loaderWithIdFn: async ({ id: _employeeId, ...params }) =>
        await this.#service.list({
          ...params,
          employmentId,
          filters: { ...params.filters, year: params.filters?.year ?? new Date().getFullYear() },
        }),
    });
  }

  async getWage(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Wages"]["Client"]["GetWageResponse"]>> {
    const wageId = args.params["wage-id"];

    if (isEmptyString(wageId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the wage",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: wageId }),
    });
  }
}
