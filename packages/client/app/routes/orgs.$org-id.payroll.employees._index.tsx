import type { Route } from "./+types/orgs.$org-id.payroll.employees._index";
import { EmployeeSummariesServer } from "~/context/server/employee-summaries.server";
import { Pagination } from "~/components/core/pagination";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { EmployeesTable } from "~/components/payroll/employees/list/employees-table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";

export const loader = async (args: Route.LoaderArgs) => {
  return await EmployeeSummariesServer.create().listEmployeeSummaries(args);
};

const PayrollEmployeesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const employeeSummaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterText name="search" label={i18n.core.label.search} />
        </ListFilters>

        <WriteGuard>
          <Button
            nativeButton={false}
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: "/employees/new",
                })}
              />
            }
          >
            <Plus />
            {i18n.employees.action.create}
          </Button>
        </WriteGuard>
      </div>

      <EmployeesTable employeeSummaries={employeeSummaries} />

      <Pagination count={employeeSummaries.length} />
    </div>
  );
};

export default PayrollEmployeesPage;
