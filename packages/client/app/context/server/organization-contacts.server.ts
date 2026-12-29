import type { LoaderFunctionArgs } from "react-router";
import { ServerLoader } from "~/context/server/_server";
import { OrganizationContactsService } from "~/lib/services/organization-contacts.services";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";

export class OrganizationContactsServer extends ServerLoader {
  #service = OrganizationContactsService.create();

  private constructor(init: { context: string }) {
    super(init);
  }

  static create(): OrganizationContactsServer {
    return new OrganizationContactsServer({ context: "organization-contacts" });
  }

  async listOrganizationContacts(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsResponse"]>> {
    return await this._loadListNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the organization contacts",
      defaultSort: { field: "lastName", direction: "asc" },
      filtersSchema: ApiSchema.OrganizationContacts.GetOrganizationContactsFiltersQuerySchema,
      loaderWithOrgIdFn: ({ query, ...rest }) =>
        this.#service.list({ ...rest, query: { ...query, count: { mode: "exact" } } }),
    });
  }

  async listAllOrganizationContacts(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsResponse"]>> {
    return await this._loadNested({
      args,
      errorFallbackMsg: "Unexpected error while loading the organization contacts",
      loaderWithOrgIdFn: this.#service.listAll,
    });
  }

  async getOrganizationContact(
    args: LoaderFunctionArgs,
  ): Promise<Option<Api["OrganizationContacts"]["Client"]["GetOrganizationContactResponse"]>> {
    return await this._loadNestedWithId({
      args,
      errorFallbackMsgs: {
        load: "Unexpected error while loading the organization contact",
        missingId: "Missing organization contact ID",
      },
      loaderWithIdsFn: this.#service.getById,
    });
  }
}
