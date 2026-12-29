import type { Route } from "./+types/orgs.$org-id.billing.clients._index";
import { ClientsServer } from "~/context/server/clients.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { ClientsTable } from "~/components/billing/clients/list/clients-table";
import { ClientsToolbar } from "~/components/billing/clients/list/clients-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await ClientsServer.create().listClients(args);
};

const OrganizationClientsPage = ({ loaderData }: Route.ComponentProps) => {
  const clients = loaderData?.data ?? [];

  return (
    <ListPage>
      <ClientsToolbar />

      <ClientsTable clients={clients} />

      <Pagination
        count={clients.length}
        total={loaderData?.pagination?.total}
      />
    </ListPage>
  );
};

export default OrganizationClientsPage;
