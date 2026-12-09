import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type {
  ApiEmployeeBankRelationsGetByIdArgs,
  ApiEmployeesGetByIdArgs,
} from "~/lib/api/_employees";

export class ApiEmployeeBankRelationsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmployeeBankRelationsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
    filters,
  }: ApiEmployeesGetByIdArgs &
    ApiListArgs<
      Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationsFilters"]
    >): Promise<Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationsResponse"]> => {
    const response = await fetch(
      `${this.apiUrl}/payroll/employees/${id}/bank-relations?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employees/${id}/bank-relations`,
      });
    }

    return ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsResponseSchema.parse(
      await response.json(),
    );
  };

  getById = async ({
    id,
  }: ApiEmployeeBankRelationsGetByIdArgs): Promise<
    Api["EmployeeBankRelations"]["Client"]["GetEmployeeBankRelationResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/payroll/bank-relations/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/bank-relations/${id}`,
      });
    }

    return ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationResponseSchema.parse(
      await response.json(),
    );
  };
}
