import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiBatchesGetByIdArgs } from "~/lib/api/_batches";

export class ApiBatchSummariesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiBatchSummariesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    orgId,
    query,
    filters,
  }: ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["BatchSummaries"]["Client"]["GetBatchSummariesFilters"]>): Promise<
    Api["BatchSummaries"]["Client"]["GetBatchSummariesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/payroll/batch-summaries?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.BatchSummaries.GetBatchSummariesFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/payroll/batch-summaries`,
      });
    }

    return ApiSchema.BatchSummaries.GetBatchSummariesResponseSchema.parse(await response.json());
  };

  getById = async ({
    id,
  }: ApiBatchesGetByIdArgs): Promise<
    Api["BatchSummaries"]["Client"]["GetBatchSummaryResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/batch-summaries/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/batch-summaries/${id}`,
      });
    }

    return ApiSchema.BatchSummaries.GetBatchSummaryResponseSchema.parse(await response.json());
  };
}
