import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiEmploymentsGetByIdArgs, ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class ApiEmploymentsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmploymentsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
    filters,
  }: ApiEmployeesGetByIdArgs &
    ApiListArgs<Api["Employments"]["Client"]["GetEmploymentsFilters"]>): Promise<
    Api["Employments"]["Client"]["GetEmploymentsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employees/${id}/employments?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.Employments.GetEmploymentsFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employees/${id}/employments`,
      });
    }

    return ApiSchema.Employments.GetEmploymentsResponseSchema.parse(await response.json());
  };

  getById = async ({
    id,
  }: ApiEmploymentsGetByIdArgs): Promise<Api["Employments"]["Client"]["GetEmploymentResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employments/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employments/${id}`,
      });
    }

    return ApiSchema.Employments.GetEmploymentResponseSchema.parse(await response.json());
  };
}
