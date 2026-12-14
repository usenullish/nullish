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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="includeEnded"
            label={i18n.wages.label.status}
            emptyLabel={i18n.wages.label.active}
            options={[{ value: "true", label: i18n.core.label.all }]}
          />
        </ListFilters>

        <WriteGuard>
          <Button nativeButton={false} render={<Link to={employeePath("/wages/new")} />}>
            <Plus />
            {i18n.wages.action.add}
          </Button>
        </WriteGuard>
      </div>

      <WagesTable wages={wages} wagesPath={employeePath("/wages")} wageTypes={wageTypes} />
    </div>
  );
};
