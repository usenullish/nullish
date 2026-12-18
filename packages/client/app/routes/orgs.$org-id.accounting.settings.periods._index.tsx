import type { Route } from "./+types/orgs.$org-id.accounting.settings.periods._index";
import { PeriodsServer } from "~/context/server/periods.server";
import { PeriodsTable } from "~/components/settings/periods/list/periods-table";
import { Pagination } from "~/components/core/pagination";
import { PeriodsToolbar } from "~/components/settings/periods/list/periods-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await PeriodsServer.create().listPeriods(args);
};

const OrganizationPeriodsPage = ({ loaderData }: Route.ComponentProps) => {
  const periods = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <PeriodsToolbar />

      <PeriodsTable periods={periods} />

      <Pagination count={periods.length} />
    </div>
  );
};

export default OrganizationPeriodsPage;
