import type { Route } from "./+types/orgs.$org-id.migrations._index";
import { MigrationsServer } from "~/context/server/migrations.server";
import { Pagination } from "~/components/core/pagination";
import { MigrationsTable } from "~/components/settings/migrations/list/migrations-table";
import { MigrationsToolbar } from "~/components/settings/migrations/list/migrations-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await MigrationsServer.create().listMigrations(args);
};

const OrganizationMigrationsPage = ({ loaderData }: Route.ComponentProps) => {
  const migrations = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <MigrationsToolbar />

      <MigrationsTable migrations={migrations} />

      <Pagination count={migrations.length} />
    </div>
  );
};

// /orgs/:orgId/migrations
export default OrganizationMigrationsPage;
