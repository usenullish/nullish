import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiStatutoryAdminCostRatesGetByIdArgs } from "~/lib/api/_statutory-admin-cost-rates";

export class ApiStatutoryAdminCostRatesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiStatutoryAdminCostRatesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiStatutoryAdminCostRatesGetByIdArgs): Promise<
    Api["StatutoryAdminCostRates"]["Client"]["GetStatutoryAdminCostRateResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/admin-cost-rates/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/admin-cost-rates/${id}`,
      });
    }

    return ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRateResponseSchema.parse(
      await response.json(),
    );
  };
}
