import { Api as AppApi } from "~/lib/api/_api";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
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
}
