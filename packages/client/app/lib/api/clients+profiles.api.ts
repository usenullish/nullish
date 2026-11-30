import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiProfilesGetByIdArgs, ApiWithClientIdArgs } from "~/lib/api/_clients";

export class ApiProfiles extends AppApi {
  static create(): ApiProfiles {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    clientId,
  }: {
    body: Api["Profiles"]["Client"]["CreateProfileBody"];
  } & ApiWithClientIdArgs): Promise<Api["Profiles"]["Client"]["CreateProfileResponse"]> => {
    const response = await fetch(`${this.apiUrl}/billing/clients/${clientId}/profiles`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Profiles.CreateProfileRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /billing/clients/${clientId}/profiles`,
      });
    }

    const result = await response.json();

    return ApiSchema.Profiles.CreateProfileResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["Profiles"]["Client"]["UpdateProfileBody"];
  } & ApiProfilesGetByIdArgs): Promise<Api["Profiles"]["Client"]["UpdateProfileResponse"]> => {
    const response = await fetch(`${this.apiUrl}/billing/profiles/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.Profiles.UpdateProfileRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({ response, message: `Cannot patch /billing/profiles/${id}` });
    }

    const result = await response.json();

    return ApiSchema.Profiles.UpdateProfileResponseSchema.parse(result);
  };

  delete = async ({ id }: ApiProfilesGetByIdArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/billing/profiles/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({ response, message: `Cannot delete /billing/profiles/${id}` });
    }
  };
}
