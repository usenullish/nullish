import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiClientsGetByIdArgs, ApiProfilesGetByIdArgs } from "~/lib/api/_clients";

export class ApiProfilesSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiProfilesSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    id,
    query,
  }: ApiClientsGetByIdArgs & ApiListArgs): Promise<
    Api["Profiles"]["Client"]["GetProfilesResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/billing/clients/${id}/profiles?${this.listSearchParams({ query })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /billing/clients/${id}/profiles`,
      });
    }

    return ApiSchema.Profiles.GetProfilesResponseSchema.parse(await response.json());
  };

  getById = async ({
    id,
  }: ApiProfilesGetByIdArgs): Promise<Api["Profiles"]["Client"]["GetProfileResponse"]> => {
    const response = await fetch(`${this.apiUrl}/billing/profiles/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({ response, message: `Cannot get /billing/profiles/${id}` });
    }

    return ApiSchema.Profiles.GetProfileResponseSchema.parse(await response.json());
  };
}
