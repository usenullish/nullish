import type { Route } from "./+types/orgs.$org-id.billing.clients._index";
import { useOrganizationEvent } from "~/context/hooks/organization-events.hooks";
import { ClientsServer } from "~/context/server/clients.server";
import { Pagination } from "~/components/core/pagination";
import { ClientsTable } from "~/components/billing/clients/list/clients-table";
import { ClientsToolbar } from "~/components/billing/clients/list/clients-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await ClientsServer.create().listClients(args);
};

const OrganizationClientsPage = ({ loaderData }: Route.ComponentProps) => {
  useOrganizationEvent({
    key: "clients.changed",
    callback: () => console.log("clients.changed"),
  });

  const clients = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ClientsToolbar />

      <ClientsTable clients={clients} />

      <Pagination count={clients.length} />
    </div>
  );
};

export default OrganizationClientsPage;
