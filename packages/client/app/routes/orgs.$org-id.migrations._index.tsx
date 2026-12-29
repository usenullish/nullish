import type { Route } from "./+types/orgs.$org-id.migrations._index";
import { MigrationsServer } from "~/context/server/migrations.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { MigrationsTable } from "~/components/settings/migrations/list/migrations-table";
import { MigrationsToolbar } from "~/components/settings/migrations/list/migrations-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await MigrationsServer.create().listMigrations(args);
};

const OrganizationMigrationsPage = ({ loaderData }: Route.ComponentProps) => {
  const migrations = loaderData?.data ?? [];

  return (
    <ListPage>
      <MigrationsToolbar />

      <MigrationsTable migrations={migrations} />

      <Pagination count={migrations.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

// /orgs/:orgId/migrations
export default OrganizationMigrationsPage;
