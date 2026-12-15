import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiPayslipStatutoryContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipStatutoryContributions extends AppApi {
  static create(): ApiPayslipStatutoryContributions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  update = async ({
    id,
    body,
  }: {
    body: Api["PayslipStatutoryContributions"]["Client"]["UpdatePayslipStatutoryContributionBody"];
  } & ApiPayslipStatutoryContributionsGetByIdArgs): Promise<
    Api["PayslipStatutoryContributions"]["Client"]["UpdatePayslipStatutoryContributionResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-statutory-contributions/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema:
          ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/payslip-statutory-contributions/${id}`,
      });
    }

    return ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionResponseSchema.parse(
      await response.json(),
    );
  };

  delete = async ({ id }: ApiPayslipStatutoryContributionsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-statutory-contributions/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/payslip-statutory-contributions/${id}`,
      });
    }
  };
}
