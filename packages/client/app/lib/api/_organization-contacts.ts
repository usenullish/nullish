import type { Api } from "@usenullish/nullish-schema/server";

export interface ApiOrganizationContactsGetByIdArgs {
  id: NonNullable<
    Api["OrganizationContacts"]["Client"]["GetOrganizationContactResponse"]["contact"]
  >["id"];
}

export interface ApiOrganizationContactsWritableArgs {
  contactId: Api["OrganizationContacts"]["Client"]["OrganizationContact"]["id"];
}
