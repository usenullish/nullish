import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiBatchesGetByIdArgs } from "~/lib/api/_batches";
import type { ApiPayslipsGetByIdArgs } from "~/lib/api/_payslips";

export class ApiBatchesPayslipSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiBatchesPayslipSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
  }: ApiBatchesGetByIdArgs & ApiListArgs): Promise<
    Api["PayslipSummaries"]["Client"]["GetPayslipSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/batches/${id}/payslip-summaries?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batches/${id}/payslip-summaries`,
      });
    }

    return ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema.parse(
      await response.json(),
    );
  };

  getById = async ({
    id,
  }: ApiPayslipsGetByIdArgs): Promise<
    Api["PayslipSummaries"]["Client"]["GetPayslipSummaryResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/payslip-summaries/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/payslip-summaries/${id}`,
      });
    }

    return ApiSchema.PayslipSummaries.GetPayslipSummaryResponseSchema.parse(await response.json());
  };
}
