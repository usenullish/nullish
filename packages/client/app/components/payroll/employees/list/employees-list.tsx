import { startTransition, useCallback, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { ListPage } from "~/components/core/list-page";
import { MoreActions } from "~/components/core/more-actions";
import { Pagination } from "~/components/core/pagination";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { EmployeesTable } from "~/components/payroll/employees/list/employees-table";
import { IssueSalaryCertificates } from "~/components/payroll/employees/list/issue-salary-certificates";
import { PdfSalaryCertificates } from "~/components/payroll/employees/list/pdf-salary-certificates";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "~/ui/components/dropdown-menu";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];

export const EmployeesList = ({
  employeeSummaries,
  total,
  contacts,
}: {
  employeeSummaries: EmployeeSummary[];
  total?: number;
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const [selection, setSelection] = useState<
    ReadonlyMap<EmployeeSummary["employee"]["id"], EmployeeSummary>
  >(() => new Map());
  const [issueOpen, setIssueOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const clearSelection = useCallback(() => startTransition(() => setSelection(new Map())), []);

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
    <ListPage>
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
              {...testId(testIds.employees.add)}
            >
              <Plus />
              {i18n.employees.action.create}
            </Button>

            <MoreActions testId={testIds.employees.moreActions}>
              <DropdownMenuItem
                onClick={() => setIssueOpen(true)}
                {...testId(testIds.employees.issueCertificates)}
              >
                {i18n.salary_certificates.action.issue_selected}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setPdfOpen(true)}
                {...testId(testIds.employees.printCertificates)}
              >
                {i18n.salary_certificates.action.print_selected}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={clearSelection}
                {...testId(testIds.employees.clearSelection)}
              >
                {i18n.insurances.action.clear_selection}
              </DropdownMenuItem>
            </MoreActions>
          </div>
        </WriteGuard>
      </div>

      <EmployeesTable
        employeeSummaries={employeeSummaries}
        selection={selection}
        onToggle={toggle}
        onToggleAll={toggleAll}
      />

      <Pagination count={employeeSummaries.length} total={total} />

      <IssueSalaryCertificates
        organizationId={organization.id}
        employeeSummaries={[...selection.values()]}
        open={issueOpen}
        onOpenChange={setIssueOpen}
        onIssued={clearSelection}
      />

      <PdfSalaryCertificates
        organizationId={organization.id}
        employeeSummaries={[...selection.values()]}
        contacts={contacts}
        open={pdfOpen}
        onOpenChange={setPdfOpen}
      />
    </ListPage>
  );
};
