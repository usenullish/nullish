import { useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, nonNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { DeleteEmployment } from "~/components/payroll/employees/employments/delete-employment";
import { PositionsTable } from "~/components/payroll/employees/positions/positions-table";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatDate } from "~/kit/format/date.hooks";

export const Employment = ({
  employment,
  positions,
  workingSchedules,
}: {
  employment: Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number]>;
  positions: Api["Positions"]["Client"]["Position"][];
  workingSchedules: Api["WorkingSchedules"]["Client"]["WorkingSchedule"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const formatDate = useFormatDate();
  const [deleteOpen, setDeleteOpen] = useState(false);

  const employeePath = (path: `/${string}`) =>
    PayrollPath.create({ organizationId: organization.id }).to({
      path: `/employees/${employee.id}${path}`,
    });

  const newButton = (
    <Button nativeButton={false} render={<Link to={employeePath("/employments/new")} />}>
      <Plus />
      {i18n.employments.action.add}
    </Button>
  );

  if (isNullish(employment)) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-xs text-muted-foreground">{i18n.employments.text.empty}</p>

        <WriteGuard>{newButton}</WriteGuard>
      </div>
    );
  }

  const current = positions.find(({ endOn }) => isNullish(endOn));

  const rows = [
    { label: i18n.employments.label.start_on, value: formatDate(employment.startOn) },
    {
      label: i18n.employments.label.end_on,
      value: isNullish(employment.endOn) ? null : formatDate(employment.endOn),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          {rows
            .filter(({ value }) => nonNullish(value))
            .map(({ label, value }) => (
              <div key={label} className="contents">
                <dt className="text-muted-foreground">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>

        <WriteGuard>
          <div className="flex flex-wrap gap-2">
            {isNullish(employment.endOn) ? (
              <>
                {nonNullish(current) && (
                  <Button
                    nativeButton={false}
                    render={<Link to={employeePath(`/positions/${current.id}/change`)} />}
                  >
                    {i18n.positions.action.change}
                  </Button>
                )}

                <Button
                  variant="outline"
                  nativeButton={false}
                  render={<Link to={employeePath(`/employments/${employment.id}/end`)} />}
                >
                  {i18n.employments.action.end}
                </Button>
              </>
            ) : (
              newButton
            )}

            <Button variant="outline" onClick={() => setDeleteOpen(true)}>
              {i18n.core.action.delete}
            </Button>

            <DeleteEmployment
              employment={employment}
              open={deleteOpen}
              onOpenChange={setDeleteOpen}
            />
          </div>
        </WriteGuard>
      </div>

      <div className="flex flex-col gap-4">
        <ListFilters>
          <FilterSelect
            name="includeEnded"
            label={i18n.positions.label.status}
            emptyLabel={i18n.positions.label.active}
            options={[{ value: "true", label: i18n.core.label.all }]}
          />
        </ListFilters>

        <PositionsTable
          positions={positions}
          positionsPath={employeePath("/positions")}
          workingSchedules={workingSchedules}
        />
      </div>
    </div>
  );
};
