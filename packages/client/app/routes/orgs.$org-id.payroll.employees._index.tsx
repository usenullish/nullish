import type { Route } from "./+types/orgs.$org-id.payroll.employees._index";
import { EmployeeSummariesServer } from "~/context/server/employee-summaries.server";
import { WorkingSchedulesServer } from "~/context/server/working-schedules.server";
import { Pagination } from "~/components/core/pagination";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { EmployeesTable } from "~/components/payroll/employees/list/employees-table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { startTransition, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { SalaryCertificateStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { PayrollPath } from "~/navigation";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { WorkingScheduleGuard } from "~/components/payroll/employees/guards/working-schedule-guard";
import {
  type DraftSalaryCertificate,
  IssueSalaryCertificates,
} from "~/components/payroll/employees/list/issue-salary-certificates";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];

export const loader = async (args: Route.LoaderArgs) => {
  const [employeeSummaries, workingSchedules] = await Promise.all([
    EmployeeSummariesServer.create().listEmployeeSummaries(args),
    WorkingSchedulesServer.create().listAll(args),
  ]);

  return { employeeSummaries, workingSchedules };
};

const PayrollEmployeesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const employeeSummaries = loaderData.employeeSummaries?.data ?? [];

  const [selection, setSelection] = useState<
    ReadonlyMap<EmployeeSummary["employee"]["id"], EmployeeSummary>
  >(() => new Map());
  const [issueOpen, setIssueOpen] = useState(false);

  const drafts: DraftSalaryCertificate[] = [...selection.values()].flatMap(
    ({ employee, certificates }) =>
      certificates
        .filter(({ status }) => status === SalaryCertificateStatus.DRAFT)
        .map((certificate) => ({ employee, certificate })),
  );

  const toggle = (summary: EmployeeSummary) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        if (next.has(summary.employee.id)) {
          next.delete(summary.employee.id);
        } else {
          next.set(summary.employee.id, summary);
        }
        return next;
      }),
    );

  const toggleAll = (checked: boolean) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        employeeSummaries.forEach((summary) =>
          checked ? next.set(summary.employee.id, summary) : next.delete(summary.employee.id),
        );
        return next;
      }),
    );

  return (
    <WorkingScheduleGuard workingSchedules={loaderData.workingSchedules}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ListFilters>
            <FilterText name="search" label={i18n.core.label.search} />
          </ListFilters>

          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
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

              {drafts.length > 0 && (
                <Button variant="secondary" onClick={() => setIssueOpen(true)}>
                  {i18n.salary_certificates.action.issue_all}
                </Button>
              )}
            </div>
          </WriteGuard>
        </div>

        <EmployeesTable
          employeeSummaries={employeeSummaries}
          selection={selection}
          onToggle={toggle}
          onToggleAll={toggleAll}
        />

        <Pagination count={employeeSummaries.length} />

        <IssueSalaryCertificates drafts={drafts} open={issueOpen} onOpenChange={setIssueOpen} />
      </div>
    </WorkingScheduleGuard>
  );
};

export default PayrollEmployeesPage;
