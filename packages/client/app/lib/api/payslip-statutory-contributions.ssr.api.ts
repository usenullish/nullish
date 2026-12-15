import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiPayslipStatutoryContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipStatutoryContributionsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPayslipStatutoryContributionsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiPayslipStatutoryContributionsGetByIdArgs): Promise<
    Api["PayslipStatutoryContributions"]["Client"]["GetPayslipStatutoryContributionResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-statutory-contributions/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslip-statutory-contributions/${id}`,
      });
    }

    return ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionResponseSchema.parse(
      await response.json(),
    );
  };
}
