import type { Route } from "./+types/orgs.$org-id.payroll.employees._index";
import { EmployeesServer } from "~/context/server/employees.server";
import { Pagination } from "~/components/core/pagination";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { EmployeesTable } from "~/components/payroll/employees/list/employees-table";
import { useI18n } from "~/kit/i18n/i18n.context";

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeesServer.create().listEmployees(args);
};

const PayrollEmployeesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();

  const employees = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <ListFilters>
        <FilterText name="search" label={i18n.core.label.search} />
      </ListFilters>

      <EmployeesTable employees={employees} />

      <Pagination count={employees.length} />
    </div>
  );
};

export default PayrollEmployeesPage;
