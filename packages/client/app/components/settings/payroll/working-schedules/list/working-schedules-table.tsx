import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { SortableHeader } from "~/components/core/sortable-header";
import { WorkingScheduleActions } from "~/components/settings/payroll/working-schedules/list/working-schedule-actions";
import { useFormatWeeklyHours } from "~/kit/data/working-schedules.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";

export const WorkingSchedulesTable = ({
  workingSchedules,
}: {
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const formatWeeklyHours = useFormatWeeklyHours();

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="weeklyHours" label={i18n.working_schedules.label.weekly_hours} />
          <SortableHeader field="description" label={i18n.core.label.description} />
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {workingSchedules.length === 0 ? (
          <TableRow>
            <TableCell colSpan={3} className="text-muted-foreground">
              <ListEmpty label={i18n.working_schedules.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          workingSchedules.map((workingSchedule) => (
            <TableRow key={workingSchedule.id}>
              <TableCell className="tabular-nums">
                {formatWeeklyHours(workingSchedule.weeklyHours)}
              </TableCell>
              <TableCell className="whitespace-normal">
                {workingSchedule.description ?? ""}
              </TableCell>
              <TableCell className="w-px">
                <WorkingScheduleActions workingSchedule={workingSchedule} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
