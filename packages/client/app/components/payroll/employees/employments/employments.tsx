import { Link, useSearchParams } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { Pagination } from "~/components/core/pagination";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { EmploymentActions } from "~/components/payroll/employees/employments/employment-actions";
import { Button } from "~/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useFormatWeeklyHours } from "~/kit/data/working-schedules.hooks";

type Employment = Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number];

export const Employments = ({
  employments,
  workingSchedules,
}: {
  employments: Employment[];
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const formatDate = useFormatDate();
  const formatWeeklyHours = useFormatWeeklyHours();

  const weeklyHoursOf = ({ workingScheduleId, activityRate }: Employment): string => {
    const scheduleWeeklyHours = workingSchedules.find(
      ({ id }) => id === workingScheduleId,
    )?.weeklyHours;

    return isNullish(scheduleWeeklyHours) || isNullish(activityRate)
      ? ""
      : formatWeeklyHours((scheduleWeeklyHours * activityRate) / 100);
  };

  const [searchParams] = useSearchParams();
  const includeEnded = searchParams.get("includeEnded") === "true";

  const employmentsPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/employees/${employee.id}/employments`,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="includeEnded"
            label={i18n.employments.label.status}
            emptyLabel={i18n.employments.label.active}
            options={[{ value: "true", label: i18n.core.label.all }]}
          />
        </ListFilters>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={`${employmentsPath}/new`} />}>
            <Plus />
            {i18n.employments.action.add}
          </Button>
        </WriteGuard>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.employments.label.working_time}</TableHead>
            <TableHead>{i18n.employments.label.activity_rate}</TableHead>
            <TableHead>{i18n.employments.label.weekly_hours}</TableHead>
            <TableHead>{i18n.employments.label.start_on}</TableHead>
            {includeEnded && <TableHead>{i18n.employments.label.end_on}</TableHead>}
            <TableHead className="w-px" />
          </TableRow>
        </TableHeader>

        <TableBody>
          {employments.length === 0 ? (
            <TableRow>
              <TableCell colSpan={includeEnded ? 6 : 5} className="text-muted-foreground">
                {includeEnded ? i18n.employments.text.empty : i18n.employments.text.empty_active}
              </TableCell>
            </TableRow>
          ) : (
            employments.map((employment) => (
              <TableRow key={employment.id}>
                <TableCell>{i18n.employments.working_time[employment.workingTime]}</TableCell>
                <TableCell>{employment.activityRate}</TableCell>
                <TableCell className="tabular-nums">{weeklyHoursOf(employment)}</TableCell>
                <TableCell>{formatDate(employment.startOn)}</TableCell>
                {includeEnded && (
                  <TableCell>
                    {nonNullish(employment.endOn) ? formatDate(employment.endOn) : null}
                  </TableCell>
                )}
                <TableCell className="w-px">
                  <EmploymentActions
                    employment={employment}
                    employmentPath={`${employmentsPath}/${employment.id}`}
                  />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={employments.length} />
    </div>
  );
};
