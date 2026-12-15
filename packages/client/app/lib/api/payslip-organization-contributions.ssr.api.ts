import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiPayslipOrganizationContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipOrganizationContributionsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPayslipOrganizationContributionsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiPayslipOrganizationContributionsGetByIdArgs): Promise<
    Api["PayslipOrganizationContributions"]["Client"]["GetPayslipOrganizationContributionResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/payslip-organization-contributions/${id}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslip-organization-contributions/${id}`,
      });
    }

    return ApiSchema.PayslipOrganizationContributions.GetPayslipOrganizationContributionResponseSchema.parse(
      await response.json(),
    );
  };
}
