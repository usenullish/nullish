import type { Route } from "./+types/orgs.$org-id.billing.clients.$id.contacts._index";
import { ContactsServer } from "~/context/server/clients+contacts.server";
import { Pagination } from "~/components/core/pagination";
import { ClientTabs } from "~/components/billing/clients/tabs/client-tabs";
import { BillingPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { ContactsToolbar } from "~/components/billing/clients/contacts/contacts-toolbar";
import { ContactsTable } from "~/components/billing/clients/contacts/contacts-table";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => BillingPath.create({ organizationId }).to({ path: "/clients" }),
    label: ({ i18n }) => i18n.clients.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await ContactsServer.create().listContactsByClientId(args);
};

// /orgs/:org-id/billing/clients/:id/contacts
const ClientContactsPage = ({ loaderData }: Route.ComponentProps) => {
  const contacts = loaderData?.data ?? [];

  return (
    <>
      <ClientTabs />

      <div className="flex flex-col gap-4">
        <ContactsToolbar />

        <ContactsTable contacts={contacts} />

        <Pagination count={contacts.length} />
      </div>
    </>
  );
};

export default ClientContactsPage;
