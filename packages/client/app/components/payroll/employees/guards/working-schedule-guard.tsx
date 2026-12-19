import type { ReactNode } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import type { Option } from "@usenullish/nullish-common";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";
import { WriteGuard } from "~/components/auth/guards/write-guard";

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
    <div className="flex flex-col items-start gap-4">
      <p className="text-xs text-muted-foreground">{i18n.employees.text.no_working_schedule}</p>

      <WriteGuard>
        <Button
          nativeButton={false}
          render={
            <Link
              to={PayrollPath.create({ organizationId: organization.id }).to({
                path: "/settings/working-schedules/new",
              })}
            />
          }
          {...testId(testIds.workingSchedules.create)}
        >
          <Plus />
          {i18n.working_schedules.action.create}
        </Button>
      </WriteGuard>
    </div>
  );
};
