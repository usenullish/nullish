import type { Route } from "./+types/orgs.$org-id.settings.organization.contacts._index";
import { OrganizationContactsServer } from "~/context/server/organization-contacts.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { OrganizationContactsTable } from "~/components/settings/organizations/contacts/list/organization-contacts-table";
import { OrganizationContactsToolbar } from "~/components/settings/organizations/contacts/list/organization-contacts-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await OrganizationContactsServer.create().listOrganizationContacts(args);
};

const OrganizationContactsPage = ({ loaderData }: Route.ComponentProps) => {
  const contacts = loaderData?.data ?? [];

  return (
    <ListPage>
      <OrganizationContactsToolbar />

      <OrganizationContactsTable contacts={contacts} />

      <Pagination count={contacts.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default OrganizationContactsPage;
