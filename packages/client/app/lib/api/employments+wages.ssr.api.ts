import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiWagesGetByIdArgs, ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export class ApiWagesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiWagesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    employmentId,
    query,
    filters,
  }: ApiWithEmploymentIdArgs & ApiListArgs<Api["Wages"]["Client"]["GetWagesFilters"]>): Promise<
    Api["Wages"]["Client"]["GetWagesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/wages?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.Wages.GetWagesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employments/${employmentId}/wages`,
      });
    }

    return ApiSchema.Wages.GetWagesResponseSchema.parse(await response.json());
  };

  getById = async ({
    id,
  }: ApiWagesGetByIdArgs): Promise<Api["Wages"]["Client"]["GetWageResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/wages/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/wages/${id}`,
      });
    }

    return ApiSchema.Wages.GetWageResponseSchema.parse(await response.json());
  };
}
