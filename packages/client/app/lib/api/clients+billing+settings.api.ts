import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiClientBillingSettingsGetByIdArgs, ApiWithClientIdArgs } from "~/lib/api/_clients";

export class ApiClientBillingSettings extends AppApi {
  static create(): ApiClientBillingSettings {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    clientId,
  }: {
    body: Api["ClientBillingSettings"]["Client"]["CreateClientBillingSettingBody"];
  } & ApiWithClientIdArgs): Promise<
    Api["ClientBillingSettings"]["Client"]["CreateClientBillingSettingResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/billing/clients/${clientId}/billing-settings`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.ClientBillingSettings.CreateClientBillingSettingRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /billing/clients/${clientId}/billing-settings`,
      });
    }

    const result = await response.json();

    return ApiSchema.ClientBillingSettings.CreateClientBillingSettingResponseSchema.parse(result);
  };

  update = async ({
    id,
    body,
  }: {
    body: Api["ClientBillingSettings"]["Client"]["UpdateClientBillingSettingBody"];
  } & ApiClientBillingSettingsGetByIdArgs): Promise<
    Api["ClientBillingSettings"]["Client"]["UpdateClientBillingSettingResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/billing/client-billing-settings/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.ClientBillingSettings.UpdateClientBillingSettingRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /billing/client-billing-settings/${id}`,
      });
    }

    const result = await response.json();

    return ApiSchema.ClientBillingSettings.UpdateClientBillingSettingResponseSchema.parse(result);
  };
}
