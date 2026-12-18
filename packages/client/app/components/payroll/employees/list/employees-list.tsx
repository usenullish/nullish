import { startTransition, useCallback, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { Pagination } from "~/components/core/pagination";
import { FilterText, ListFilters } from "~/components/core/list-filters";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { EmployeesTable } from "~/components/payroll/employees/list/employees-table";
import { IssueSalaryCertificates } from "~/components/payroll/employees/list/issue-salary-certificates";
import { PdfSalaryCertificates } from "~/components/payroll/employees/list/pdf-salary-certificates";
import { useOrganization } from "~/context/contexts/organization.context";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];

export const EmployeesList = ({
  employeeSummaries,
  contacts,
}: {
  employeeSummaries: EmployeeSummary[];
  contacts: Api["OrganizationContacts"]["Client"]["OrganizationContact"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const [selection, setSelection] = useState<
    ReadonlyMap<EmployeeSummary["employee"]["id"], EmployeeSummary>
  >(() => new Map());
  const [issueOpen, setIssueOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const onIssued = useCallback(() => startTransition(() => setSelection(new Map())), []);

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

            <Button variant="secondary" onClick={() => setIssueOpen(true)}>
              {i18n.salary_certificates.action.issue_selected}
            </Button>

            <Button variant="secondary" onClick={() => setPdfOpen(true)}>
              {i18n.salary_certificates.action.print_selected}
            </Button>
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

      <IssueSalaryCertificates
        organizationId={organization.id}
        employeeSummaries={[...selection.values()]}
        open={issueOpen}
        onOpenChange={setIssueOpen}
        onIssued={onIssued}
      />

      <PdfSalaryCertificates
        organizationId={organization.id}
        employeeSummaries={[...selection.values()]}
        contacts={contacts}
        open={pdfOpen}
        onOpenChange={setPdfOpen}
      />
    </div>
  );
};
