import type { Route } from "./+types/orgs.$org-id.payroll.settings.working-schedules";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { WorkingSchedulesTable } from "~/components/settings/payroll/working-schedules/list/working-schedules-table";
import { WorkingSchedulesToolbar } from "~/components/settings/payroll/working-schedules/list/working-schedules-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await WorkingSchedulesServer.create().listWorkingSchedules(args);
};

const PayrollWorkingSchedulesPage = ({ loaderData }: Route.ComponentProps) => {
  const workingSchedules = loaderData?.data ?? [];

  return (
    <ListPage>
      <WorkingSchedulesToolbar />

      <WorkingSchedulesTable workingSchedules={workingSchedules} />

      <Pagination count={workingSchedules.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default PayrollWorkingSchedulesPage;
