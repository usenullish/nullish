import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";

export class ApiEmployeeSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmployeeSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    orgId,
    query,
    filters,
  }: ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["EmployeeSummaries"]["Client"]["GetEmployeeSummariesFilters"]>): Promise<
    Api["EmployeeSummaries"]["Client"]["GetEmployeeSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/employee-summaries?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/employee-summaries`,
      });
    }

    return ApiSchema.EmployeeSummaries.GetEmployeeSummariesResponseSchema.parse(
      await response.json(),
    );
  };
}
