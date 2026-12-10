import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";
import { isEmptyString, type Option } from "@usenullish/nullish-common";
import { PositionsService } from "~/lib/services/employments+positions.services";

export class PositionsServer extends ServerLoader {
  #service = PositionsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): PositionsServer {
    return new PositionsServer({
      context: "employments+positions",
    });
  }

  async listPositionsByEmploymentId({
    args,
    employmentId,
  }: {
    args: LoaderFunctionArgs;
  } & ApiWithEmploymentIdArgs): Promise<
    Option<Api["Positions"]["Client"]["GetPositionsResponse"]>
  > {
    return await this._loadListWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the positions of the employment",
        missingId: "Missing employee ID",
      },
      defaultSort: { field: "startOn", direction: "desc" },
      filtersSchema: ApiSchema.Positions.GetPositionsFiltersQuerySchema,
      loaderWithIdFn: async ({ id: _employeeId, ...params }) =>
        await this.#service.list({ ...params, employmentId }),
    });
  }

  async getPosition(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["Positions"]["Client"]["GetPositionResponse"]>> {
    const positionId = args.params["position-id"];

    if (isEmptyString(positionId)) {
      return undefined;
    }

    return await this._load({
      args,
      errorFallbackMsg: "Unexpected error while loading the position",
      loaderFn: async ({ cookie }) => await this.#service.getById({ cookie, id: positionId }),
    });
  }
}
