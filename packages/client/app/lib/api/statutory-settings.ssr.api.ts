import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";

export class ApiStatutorySettingsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiStatutorySettingsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    query,
  }: ApiListArgs): Promise<Api["StatutorySettings"]["Client"]["GetStatutorySettingsResponse"]> => {
    const response = await fetch(
      `${this.apiUrl}/payroll/statutory-settings?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({ response, message: "Cannot get /payroll/statutory-settings" });
    }

    return ApiSchema.StatutorySettings.GetStatutorySettingsResponseSchema.parse(
      await response.json(),
    );
  };
}
