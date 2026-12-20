import { useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOrganization } from "~/context/contexts/organization.context";
import { useEmployee } from "~/context/contexts/employee.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { WagesTable } from "~/components/payroll/employees/wages/wages-table";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const Wages = ({
  employment,
  wages,
  wageTypes,
}: {
  employment: Option<Api["Employments"]["Client"]["GetEmploymentsResponse"]["data"][number]>;
  wages: Api["Wages"]["Client"]["Wage"][];
  wageTypes: WageTypeSummary[];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const employee = useEmployee();
  const [today] = useState(() => new Date());

  const employeePath = (path: `/${string}`) =>
    PayrollPath.create({ organizationId: organization.id }).toEmployee({
      employeeId: employee.id,
      path,
    });

  if (isNullish(employment)) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-xs text-muted-foreground">{i18n.wages.text.no_employment}</p>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/employments/new")} />}>
            <Plus />
            {i18n.employments.action.add}
          </Button>
        </WriteGuard>
      </div>
    );
  }

  const currentYear = today.getFullYear();

  const years = Array.from(
    { length: currentYear + 2 - employment.startOn.getUTCFullYear() },
    (_, index) => `${employment.startOn.getUTCFullYear() + index}`,
  )
    .reverse()
    .map((year) => ({ value: year, label: year }));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="year"
            label={i18n.wages.label.year}
            defaultValue={`${currentYear}`}
            options={years}
          />
        </ListFilters>

        <WriteGuard>
          <Button
            nativeButton={false}
            render={<Link to={employeePath("/wages/new")} />}
            {...testId(testIds.wages.add)}
          >
            <Plus />
            {i18n.wages.action.add}
          </Button>
        </WriteGuard>
      </div>

      <WagesTable wages={wages} wagesPath={employeePath("/wages")} wageTypes={wageTypes} />
    </div>
  );
};
