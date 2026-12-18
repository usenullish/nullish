import type { Cookie } from "~/lib/schemas/cookie";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import type { ApiOrganizationsGetByIdArgs } from "~/lib/api/_organizations";
import type { ApiListArgs } from "~/lib/api/_api";
import { ApiOrganizationContactsSsr } from "~/lib/api/organization-contacts.ssr.api";
import { ApiOrganizationContacts } from "~/lib/api/organization-contacts.api";
import type {
  ApiOrganizationContactsGetByIdArgs,
  ApiOrganizationContactsWritableArgs,
} from "~/lib/api/_organization-contacts";
import { Service } from "./_services";

export class OrganizationContactsService extends Service {
  private constructor() {
    super();
  }

  static create(): OrganizationContactsService {
    return new this();
  }

  list = async ({
    cookie,
    ...rest
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs &
    ApiListArgs<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsFilters"]>): Promise<
    Result<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContactsSsr.create({ cookie }).list(rest);
    });
  };

  listAll = async ({
    cookie,
    orgId,
  }: {
    cookie: Cookie;
  } & ApiOrganizationsGetByIdArgs): Promise<
    Result<Api["OrganizationContacts"]["Client"]["GetOrganizationContactsResponse"]>
  > => {
    return await tryCatch(async () => {
      const api = ApiOrganizationContactsSsr.create({ cookie });

      const contacts = await this._listAll({
        listFn: async (query) => {
          const { data: contacts } = await api.list({ orgId, query });
          return contacts;
        },
      });

      return { data: contacts };
    });
  };

  getById = async ({
    cookie,
    id,
  }: {
    cookie: Cookie;
  } & ApiOrganizationContactsGetByIdArgs): Promise<
    Result<Api["OrganizationContacts"]["Client"]["GetOrganizationContactResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContactsSsr.create({ cookie }).getById({ id });
    });
  };

  submit = async ({
    contact,
    organizationId,
  }: {
    contact: Api["OrganizationContacts"]["Client"]["CreateOrganizationContactBody"];
    organizationId: Api["Organizations"]["Client"]["Organization"]["id"];
  }): Promise<
    Result<Api["OrganizationContacts"]["Client"]["CreateOrganizationContactResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContacts.create().submit({
        body: contact,
        orgId: organizationId,
      });
    });
  };

  update = async ({
    values: body,
    contactId,
  }: {
    values: Api["OrganizationContacts"]["Client"]["UpdateOrganizationContactBody"];
  } & ApiOrganizationContactsWritableArgs): Promise<
    Result<Api["OrganizationContacts"]["Client"]["UpdateOrganizationContactResponse"]>
  > => {
    return await tryCatch(async () => {
      return await ApiOrganizationContacts.create().update({ contactId, body });
    });
  };

  delete = async ({ contactId }: ApiOrganizationContactsWritableArgs): Promise<Result<void>> => {
    return await tryCatch(async () => {
      await ApiOrganizationContacts.create().delete({ contactId });
    });
  };
}
