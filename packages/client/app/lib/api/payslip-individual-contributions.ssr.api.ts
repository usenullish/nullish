import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiPayslipIndividualContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipIndividualContributionsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPayslipIndividualContributionsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiPayslipIndividualContributionsGetByIdArgs): Promise<
    Api["PayslipIndividualContributions"]["Client"]["GetPayslipIndividualContributionResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-individual-contributions/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslip-individual-contributions/${id}`,
      });
    }

    return ApiSchema.PayslipIndividualContributions.GetPayslipIndividualContributionResponseSchema.parse(
      await response.json(),
    );
  };
}
