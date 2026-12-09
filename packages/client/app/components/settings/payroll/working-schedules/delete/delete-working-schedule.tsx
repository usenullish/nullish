import type { Api } from "@usenullish/nullish-schema/server";
import { DeleteRecord } from "~/components/core/delete-record";
import { WorkingSchedulesService } from "~/lib/services/working-schedules.services";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useWorkingScheduleLabel } from "~/kit/data/working-schedules.hooks";

export const DeleteWorkingSchedule = ({
  workingSchedule,
  open,
  onOpenChange,
}: {
  workingSchedule: Api["WorkingSchedules"]["Client"]["WorkingSchedule"];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const workingScheduleLabel = useWorkingScheduleLabel();

  return (
    <DeleteRecord
      delete={() =>
        WorkingSchedulesService.create().delete({ workingScheduleId: workingSchedule.id })
      }
      texts={{
        title: replacePlaceholders(i18n.working_schedules.text.delete_title, {
          "{name}": workingScheduleLabel(workingSchedule),
        }),
        description: i18n.working_schedules.text.delete_description,
        success: i18n.working_schedules.toast.delete_success,
        error: i18n.working_schedules.toast.delete_error,
      }}
      open={open}
      onOpenChange={onOpenChange}
    />
  );
};
