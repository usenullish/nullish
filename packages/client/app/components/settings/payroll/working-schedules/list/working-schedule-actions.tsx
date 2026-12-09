import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { RecordActions } from "~/components/core/record-actions";
import { DeleteWorkingSchedule } from "~/components/settings/payroll/working-schedules/delete/delete-working-schedule";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const WorkingScheduleActions = ({
  workingSchedule,
}: {
  workingSchedule: Api["WorkingSchedules"]["Client"]["WorkingSchedule"];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const [deleteOpen, setDeleteOpen] = useState(false);

  return (
    <RecordActions
      record={workingSchedule}
      items={
        <WriteGuard>
          <DropdownMenuItem
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: `/settings/working-schedules/${workingSchedule.id}`,
                })}
              />
            }
          >
            {i18n.core.action.edit}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setDeleteOpen(true)}>
            {i18n.core.action.delete}
          </DropdownMenuItem>
        </WriteGuard>
      }
    >
      <DeleteWorkingSchedule
        workingSchedule={workingSchedule}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </RecordActions>
  );
};
