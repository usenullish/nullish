import { isNullish, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pagination } from "~/components/core/pagination";
import { SortableHeader } from "~/components/core/sortable-header";
import { PositionActions } from "~/components/payroll/employees/positions/position-actions";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatWeeklyHours } from "~/kit/data/working-schedules.hooks";

type Position = Api["Positions"]["Client"]["Position"];

export const PositionsTable = ({
  positions,
  positionsPath,
  workingSchedules,
}: {
  positions: Position[];
  positionsPath: string;
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const formatWeeklyHours = useFormatWeeklyHours();

  const weeklyHoursOf = ({ workingScheduleId, activityRate }: Position): string => {
    const scheduleWeeklyHours = workingSchedules.find(
      ({ id }) => id === workingScheduleId,
    )?.weeklyHours;

    return isNullish(scheduleWeeklyHours) || isNullish(activityRate)
      ? ""
      : formatWeeklyHours((scheduleWeeklyHours * activityRate) / 100);
  };

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.employments.label.working_time}</TableHead>
            <TableHead>{i18n.employments.label.activity_rate}</TableHead>
            <TableHead>{i18n.employments.label.weekly_hours}</TableHead>
            <SortableHeader field="startOn" label={i18n.positions.label.start_on} />
            <TableHead>{i18n.positions.label.end_on}</TableHead>
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {positions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground">
                {i18n.positions.text.empty}
              </TableCell>
            </TableRow>
          ) : (
            positions.map((position) => (
              <TableRow key={position.id}>
                <TableCell>{i18n.employments.working_time[position.workingTime]}</TableCell>
                <TableCell>{position.activityRate}</TableCell>
                <TableCell className="tabular-nums">{weeklyHoursOf(position)}</TableCell>
                <TableCell>{formatDate(position.startOn)}</TableCell>
                <TableCell>
                  {nonNullish(position.endOn) ? formatDate(position.endOn) : null}
                </TableCell>
                <TableCell className="w-px">
                  <PositionActions
                    position={position}
                    positionPath={`${positionsPath}/${position.id}`}
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={positions.length} />
    </>
  );
};
