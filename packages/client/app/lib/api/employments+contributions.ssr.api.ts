import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiWithEmploymentIdArgs } from "~/lib/api/_employees";

export class ApiEmploymentContributionsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmploymentContributionsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    employmentId,
    query,
  }: ApiWithEmploymentIdArgs & ApiListArgs): Promise<
    Api["EmploymentContributions"]["Client"]["GetEmploymentContributionsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employments/${employmentId}/contributions?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employments/${employmentId}/contributions`,
      });
    }

    return ApiSchema.EmploymentContributions.GetEmploymentContributionsResponseSchema.parse(
      await response.json(),
    );
  };
}
