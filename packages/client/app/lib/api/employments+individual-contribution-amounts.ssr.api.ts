import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type {
  ApiIndividualContributionAmountsGetByIdArgs,
  ApiWithEmploymentIdArgs,
} from "~/lib/api/_employees";

export class ApiIndividualContributionAmountsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiIndividualContributionAmountsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    employmentId,
    query,
    filters,
  }: ApiWithEmploymentIdArgs &
    ApiListArgs<
      Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountsFilters"]
    >): Promise<
    Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/individual-contribution-amounts?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employments/${employmentId}/individual-contribution-amounts`,
      });
    }

    return ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsResponseSchema.parse(
      await response.json(),
    );
  };

  getById = async ({
    id,
  }: ApiIndividualContributionAmountsGetByIdArgs): Promise<
    Api["IndividualContributionAmounts"]["Client"]["GetIndividualContributionAmountResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/individual-contribution-amounts/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/individual-contribution-amounts/${id}`,
      });
    }

    return ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountResponseSchema.parse(
      await response.json(),
    );
  };
}
