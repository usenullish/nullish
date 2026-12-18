import { Api as AppApi } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import { API_URL } from "~/env";
import { encodeJsonBody } from "~/lib/utils/json";
import type { ApiOrganizationsWritableArgs } from "~/lib/api/_organizations";
import type { ApiOrganizationContactsWritableArgs } from "~/lib/api/_organization-contacts";

export class ApiOrganizationContacts extends AppApi {
  static create(): ApiOrganizationContacts {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl });
  }

  submit = async ({
    body,
    orgId,
  }: {
    body: Api["OrganizationContacts"]["Client"]["CreateOrganizationContactBody"];
  } & ApiOrganizationsWritableArgs): Promise<
    Api["OrganizationContacts"]["Client"]["CreateOrganizationContactResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/organizations/${orgId}/contacts`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.OrganizationContacts.CreateOrganizationContactRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot post /organizations/${orgId}/contacts`,
      });
    }

    const result = await response.json();

    return ApiSchema.OrganizationContacts.CreateOrganizationContactResponseSchema.parse(result);
  };

  update = async ({
    contactId,
    body,
  }: {
    body: Api["OrganizationContacts"]["Client"]["UpdateOrganizationContactBody"];
  } & ApiOrganizationContactsWritableArgs): Promise<
    Api["OrganizationContacts"]["Client"]["UpdateOrganizationContactResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/contacts/${contactId}`, {
      method: "PATCH",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: encodeJsonBody({
        schema: ApiSchema.OrganizationContacts.UpdateOrganizationContactRequestSchema,
        body,
      }),
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot patch /contacts/${contactId}`,
      });
    }

    const result = await response.json();

    return ApiSchema.OrganizationContacts.UpdateOrganizationContactResponseSchema.parse(result);
  };

  delete = async ({ contactId }: ApiOrganizationContactsWritableArgs): Promise<void> => {
    const response = await fetch(`${this.apiUrl}/contacts/${contactId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot delete /contacts/${contactId}`,
      });
    }
  };
}
