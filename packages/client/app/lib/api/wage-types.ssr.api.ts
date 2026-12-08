import { ApiSsr } from "~/lib/api/_api.ssr";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiWageTypesGetByIdArgs } from "~/lib/api/_wage-types";

export class ApiWageTypesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiWageTypesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  getById = async ({
    id,
  }: ApiWageTypesGetByIdArgs): Promise<Api["WageTypes"]["Client"]["GetWageTypeResponse"]> => {
    const response = await fetch(`${this.apiUrl}/payroll/wage-types/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /payroll/wage-types/${id}`,
      });
    }

    return ApiSchema.WageTypes.GetWageTypeResponseSchema.parse(await response.json());
  };
}
