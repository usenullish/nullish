import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class ApiEmployeesSalaryCertificateSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmployeesSalaryCertificateSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
  }: ApiEmployeesGetByIdArgs & ApiListArgs): Promise<
    Api["SalaryCertificateSummaries"]["Client"]["GetSalaryCertificateSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employees/${id}/salary-certificate-summaries?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employees/${id}/salary-certificate-summaries`,
      });
    }

    return ApiSchema.SalaryCertificateSummaries.GetSalaryCertificateSummariesResponseSchema.parse(
      await response.json(),
    );
  };
}
