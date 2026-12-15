import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiPayslipStatutoryAdminCostsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipStatutoryAdminCosts extends AppApi {
  static create(): ApiPayslipStatutoryAdminCosts {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  update = async ({
    id,
    body,
  }: {
    body: Api["PayslipStatutoryAdminCosts"]["Client"]["UpdatePayslipStatutoryAdminCostBody"];
  } & ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<
    Api["PayslipStatutoryAdminCosts"]["Client"]["UpdatePayslipStatutoryAdminCostResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-admin-costs/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/payslip-admin-costs/${id}`,
      });
    }

    return ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostResponseSchema.parse(
      await response.json(),
    );
  };

  delete = async ({ id }: ApiPayslipStatutoryAdminCostsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-admin-costs/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/payslip-admin-costs/${id}`,
      });
    }
  };
}
