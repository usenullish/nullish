import type { Route } from "./+types/orgs.$org-id.billing.clients._index";
import { ClientsServer } from "~/context/server/clients.server";
import { Pagination } from "~/components/core/pagination";
import { ClientsTable } from "~/components/billing/clients/list/clients-table";
import { ClientsToolbar } from "~/components/billing/clients/list/clients-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await ClientsServer.create().listClients(args);
};

const OrganizationClientsPage = ({ loaderData }: Route.ComponentProps) => {
  const clients = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ClientsToolbar />

      <ClientsTable clients={clients} />

      <Pagination count={clients.length} total={loaderData?.pagination?.total} />
    </div>
  );
};

export default OrganizationClientsPage;
