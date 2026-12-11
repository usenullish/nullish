import type { ReactNode } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";

export const WorkingScheduleGuard = ({
  workingSchedules,
  children,
}: {
  workingSchedules: Option<Api["WorkingSchedules"]["Client"]["GetWorkingSchedulesResponse"]>;
  children: ReactNode;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  if (workingSchedules?.data.length !== 0) {
    return children;
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-xs text-muted-foreground">{i18n.employees.text.no_working_schedule}</p>

      <Button
        nativeButton={false}
        render={
          <Link
            to={PayrollPath.create({ organizationId: organization.id }).to({
              path: "/settings/working-schedules/new",
            })}
          />
        }
      >
        <Plus />
        {i18n.working_schedules.action.create}
      </Button>
    </div>
  );
};
