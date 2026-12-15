import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiPayslipOrganizationContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipOrganizationContributions extends AppApi {
  static create(): ApiPayslipOrganizationContributions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  update = async ({
    id,
    body,
  }: {
    body: Api["PayslipOrganizationContributions"]["Client"]["UpdatePayslipOrganizationContributionBody"];
  } & ApiPayslipOrganizationContributionsGetByIdArgs): Promise<
    Api["PayslipOrganizationContributions"]["Client"]["UpdatePayslipOrganizationContributionResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/payslip-organization-contributions/${id}`,
      {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema:
            ApiSchema.PayslipOrganizationContributions
              .UpdatePayslipOrganizationContributionRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /payroll/payslip-organization-contributions/${id}`,
      });
    }

    return ApiSchema.PayslipOrganizationContributions.UpdatePayslipOrganizationContributionResponseSchema.parse(
      await response.json(),
    );
  };

  delete = async ({ id }: ApiPayslipOrganizationContributionsGetByIdArgs): Promise<void> => {
    const response = await fetch(
      `${this.apiUrl}/payroll/payslip-organization-contributions/${id}`,
      {
        method: "DELETE",
        credentials: "include",
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/payslip-organization-contributions/${id}`,
      });
    }
  };
}
