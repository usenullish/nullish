import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiWithPayslipIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipLineContributionSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPayslipLineContributionSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    payslipId,
    query,
    filters,
  }: ApiWithPayslipIdArgs &
    ApiListArgs<
      Api["PayslipLineContributionSummaries"]["Client"]["GetPayslipLineContributionSummariesFilters"]
    >): Promise<
    Api["PayslipLineContributionSummaries"]["Client"]["GetPayslipLineContributionSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/payslips/${payslipId}/line-contribution-summaries?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.PayslipLineContributionSummaries.GetPayslipLineContributionSummariesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslips/${payslipId}/line-contribution-summaries`,
      });
    }

    return ApiSchema.PayslipLineContributionSummaries.GetPayslipLineContributionSummariesResponseSchema.parse(
      await response.json(),
    );
  };
}
