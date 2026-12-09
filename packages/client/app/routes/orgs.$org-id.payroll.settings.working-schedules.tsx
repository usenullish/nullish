import type { Route } from "./+types/orgs.$org-id.payroll.settings.working-schedules";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { Pagination } from "~/components/core/pagination";
import { WorkingSchedulesTable } from "~/components/settings/payroll/working-schedules/list/working-schedules-table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const loader = async (args: Route.LoaderArgs) => {
  return await WorkingSchedulesServer.create().listWorkingSchedules(args);
};

const PayrollWorkingSchedulesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const workingSchedules = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <WriteGuard>
          <Button
            nativeButton={false}
            render={
              <Link
                to={PayrollPath.create({
                  organizationId: organization.id,
                }).to({ path: "/settings/working-schedules/new" })}
              />
            }
          >
            <Plus />
            {i18n.working_schedules.action.create}
          </Button>
        </WriteGuard>
      </div>

      <WorkingSchedulesTable workingSchedules={workingSchedules} />

      <Pagination count={workingSchedules.length} />
    </div>
  );
};

export default PayrollWorkingSchedulesPage;
