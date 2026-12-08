import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationContributionRatesGetByIdArgs } from "~/lib/api/_organization-contribution-rates";

export class ApiOrganizationContributionRatesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiOrganizationContributionRatesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiOrganizationContributionRatesGetByIdArgs): Promise<
    Api["OrganizationContributionRates"]["Client"]["GetOrganizationContributionRateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/contribution-rates/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/contribution-rates/${id}`,
      });
    }

    return ApiSchema.OrganizationContributionRates.GetOrganizationContributionRateResponseSchema.parse(
      await response.json(),
    );
  };
}
