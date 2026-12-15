import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiPayslipIndividualContributionsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiPayslipIndividualContributions extends AppApi {
  static create(): ApiPayslipIndividualContributions {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  updateAmount = async ({
    id,
    body,
  }: {
    body: Api["PayslipIndividualContributions"]["Client"]["UpdatePayslipIndividualContributionBody"];
  } & ApiPayslipIndividualContributionsGetByIdArgs): Promise<
    Api["PayslipIndividualContributions"]["Client"]["UpdatePayslipIndividualContributionResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/payslip-individual-contributions/${id}/update-amount`,
      {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: encodeJsonBody({
          schema:
            ApiSchema.PayslipIndividualContributions
              .UpdatePayslipIndividualContributionRequestSchema,
          body,
        }),
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/payslip-individual-contributions/${id}/update-amount`,
      });
    }

    return ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionResponseSchema.parse(
      await response.json(),
    );
  };

  delete = async ({ id }: ApiPayslipIndividualContributionsGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-individual-contributions/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/payslip-individual-contributions/${id}`,
      });
    }
  };
}
