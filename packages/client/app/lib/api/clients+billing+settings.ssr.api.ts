import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiClientsGetByIdArgs } from "~/lib/api/_clients";

export class ApiClientBillingSettingsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiClientBillingSettingsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
  }: ApiClientsGetByIdArgs & ApiListArgs): Promise<
    Api["ClientBillingSettings"]["Client"]["GetClientBillingSettingsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/billing/clients/${id}/billing-settings?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /billing/clients/${id}/billing-settings`,
      });
    }

    return ApiSchema.ClientBillingSettings.GetClientBillingSettingsResponseSchema.parse(
      await response.json(),
    );
  };
}
