import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiEmployeesGetByIdArgs } from "~/lib/api/_employees";

export class ApiEmployeeAgesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiEmployeeAgesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiEmployeesGetByIdArgs): Promise<Api["EmployeeAges"]["Client"]["GetEmployeeAgeResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/employee-ages/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/employee-ages/${id}`,
      });
    }

    return ApiSchema.EmployeeAges.GetEmployeeAgeResponseSchema.parse(await response.json());
  };
}
