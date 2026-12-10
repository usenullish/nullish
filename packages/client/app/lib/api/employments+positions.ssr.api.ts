import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiPositionsGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export class ApiPositionsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPositionsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    employmentId,
    query,
    filters,
  }: ApiWithEmploymentIdArgs &
    ApiListArgs<Api["Positions"]["Client"]["GetPositionsFilters"]>): Promise<
    Api["Positions"]["Client"]["GetPositionsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/positions?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.Positions.GetPositionsFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employments/${employmentId}/positions`,
      });
    }

    return ApiSchema.Positions.GetPositionsResponseSchema.parse(await response.json());
  };

  getById = async ({
    id,
  }: ApiPositionsGetByIdArgs): Promise<Api["Positions"]["Client"]["GetPositionResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/positions/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/positions/${id}`,
      });
    }

    return ApiSchema.Positions.GetPositionResponseSchema.parse(await response.json());
  };
}
