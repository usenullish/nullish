import { ApiSsr } from "~/lib/api/_api.ssr";
import type { ApiListArgs } from "~/lib/api/_api";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Cookie } from "~/lib/schemas/cookie";
import { API_URL } from "~/env";
import { assertNotEmptyString } from "@usenullish/nullish-common";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiOrganizationContactsGetByIdArgs } from "~/lib/api/_organization-contacts";

export class ApiOrganizationContactsSsr extends ApiSsr {
  static create(args: { cookie: Cookie }): ApiOrganizationContactsSsr {
    const apiUrl = API_URL;

    assertNotEmptyString(apiUrl, "API_URL");

    return new this({ apiUrl, ...args });
  }

  list = async ({
    orgId,
    query,
    filters,
  }: ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsFilters"]>): Promise<
    Api["OrganizationContacts"]["Client"]["GetOrganizationContactsResponse"]
  > => {
    const response = await fetch(
      `${this.apiUrl}/organizations/${orgId}/contacts?${this.listSearchParams({ query, filters: { values: filters, schema: ApiSchema.OrganizationContacts.GetOrganizationContactsFiltersQuerySchema } })}`,
      {
        headers: {
          ...this.cookieHeader(),
        },
      },
    );

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /organizations/${orgId}/contacts`,
      });
    }

    return ApiSchema.OrganizationContacts.GetOrganizationContactsResponseSchema.parse(
      await response.json(),
    );
  };

  getById = async ({
    id,
  }: ApiOrganizationContactsGetByIdArgs): Promise<
    Api["OrganizationContacts"]["Client"]["GetOrganizationContactResponse"]
  > => {
    const response = await fetch(`${this.apiUrl}/contacts/${id}`, {
      headers: {
        ...this.cookieHeader(),
      },
    });

    if (!response.ok) {
      return await this.throwError({
        response,
        message: `Cannot get /contacts/${id}`,
      });
    }

    return ApiSchema.OrganizationContacts.GetOrganizationContactResponseSchema.parse(
      await response.json(),
    );
  };
}
