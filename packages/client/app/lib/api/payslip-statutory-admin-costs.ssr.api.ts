import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiPayslipStatutoryAdminCostsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipStatutoryAdminCostsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiPayslipStatutoryAdminCostsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<
    Api["PayslipStatutoryAdminCosts"]["Client"]["GetPayslipStatutoryAdminCostResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-admin-costs/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslip-admin-costs/${id}`,
      });
    }

    return ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostResponseSchema.parse(
      await response.json(),
    );
  };
}
