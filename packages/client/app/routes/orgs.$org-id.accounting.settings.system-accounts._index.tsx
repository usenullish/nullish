import type { Route } from "./+types/orgs.$org-id.accounting.settings.system-accounts._index";
import { SystemAccountsServer } from "~/context/server/accounts-system.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { AccountsSystemTable } from "~/components/settings/accounts-system/list/accounts-system-table";
import { AccountsSystemToolbar } from "~/components/settings/accounts-system/list/accounts-system-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await SystemAccountsServer.create().listSystemAccounts(args);
};

const OrganizationSystemAccountsPage = ({ loaderData }: Route.ComponentProps) => {
  const accounts = loaderData?.data ?? [];

  return (
    <ListPage>
      <AccountsSystemToolbar />

      <AccountsSystemTable accounts={accounts} />

      <Pagination count={accounts.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default OrganizationSystemAccountsPage;
