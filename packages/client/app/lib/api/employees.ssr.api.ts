import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class ApiEmployeesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmployeesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiEmployeesGetByIdArgs): Promise<Api["Employees"]["Client"]["GetEmployeeResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employees/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employees/${id}`,
      });
    }

    return ApiSchema.Employees.GetEmployeeResponseSchema.parse(await response.json());
  };

  list = async ({
    orgId,
    query,
    filters,
  }: ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["Employees"]["Client"]["GetEmployeesFilters"]>): Promise<
    Api["Employees"]["Client"]["GetEmployeesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/employees?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.Employees.GetEmployeesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/employees`,
      });
    }

    return ApiSchema.Employees.GetEmployeesResponseSchema.parse(await response.json());
  };
}
