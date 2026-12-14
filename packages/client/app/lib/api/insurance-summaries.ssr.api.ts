import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";

export class ApiInsuranceSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiInsuranceSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    orgId,
    query,
    filters,
  }: ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesFilters"]>): Promise<
    Api["InsuranceSummaries"]["Client"]["GetInsuranceSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/insurance-summaries?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/insurance-summaries`,
      });
    }

    return ApiSchema.InsuranceSummaries.GetInsuranceSummariesResponseSchema.parse(
      await response.json(),
    );
  };
}
