import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiWithPayslipIdArgs } from "~/lib/api/_payslips";

export class ApiPayslips extends AppApi {
  static create(): ApiPayslips {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  delete = async ({ payslipId }: ApiWithPayslipIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/payroll/payslips/${payslipId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /payroll/payslips/${payslipId}`,
      });
    }
  };

  pay = async ({
    payslipId,
    body,
  }: {
    body: Api["PayslipsPay"]["Client"]["PayPayslipBody"];
  } & ApiWithPayslipIdArgs): Promise<Api["PayslipsPay"]["Client"]["PayPayslipResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/payslips/${payslipId}/pay`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.PayslipsPay.PayPayslipRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /payroll/payslips/${payslipId}/pay`,
      });
    }

    const result = await response.json();

    return ApiSchema.PayslipsPay.PayPayslipResponseSchema.parse(result);
  };
}
