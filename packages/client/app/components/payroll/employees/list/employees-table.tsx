import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { SortableHeader } from "~/components/core/sortable-header";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";
import { useOrganization } from "~/context/contexts/organization.context";
import { EmployeeActions } from "~/components/payroll/employees/list/employee-actions";
import { PayrollPath } from "~/navigation";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { EmploymentStatus } from "~/components/payroll/employees/list/employment-status";
import { Checkbox } from "~/ui/components/checkbox";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type EmployeeSummary = Api["EmployeeSummaries"]["Client"]["EmployeeSummary"];

export const EmployeesTable = ({
  employeeSummaries,
  selection,
  onToggle,
  onToggleAll,
}: {
  employeeSummaries: EmployeeSummary[];
  selection: ReadonlyMap<EmployeeSummary["employee"]["id"], EmployeeSummary>;
  onToggle: (summary: EmployeeSummary) => void;
  onToggleAll: (checked: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();
  const canWrite = useCanWrite({ organizationId: organization.id });
  const containerRef = useScrollTopOnSearch();

  const isSelected = ({ employee: { id } }: EmployeeSummary) => selection.has(id);

  const allSelected = employeeSummaries.length > 0 && employeeSummaries.every(isSelected);
  const someSelected = employeeSummaries.some(isSelected);

  const employeePath = (id: string) =>
    PayrollPath.create({ organizationId: organization.id }).toEmployee({ employeeId: id });

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          {canWrite && (
            <TableHead className="w-px">
              <Checkbox
                checked={allSelected}
                indeterminate={someSelected && !allSelected}
                onCheckedChange={onToggleAll}
              />
            </TableHead>
          )}
          <TableHead className="w-px" />
          <SortableHeader field="lastName" label={i18n.contacts.label.last_name} />
          <SortableHeader field="firstName" label={i18n.contacts.label.first_name} />
          <TableHead>{i18n.employees.label.employment}</TableHead>
          <SortableHeader field="email" label={i18n.core.label.email} />
          <TableHead>{i18n.core.label.phone}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {employeeSummaries.length === 0 ? (
          <TableRow>
            <TableCell colSpan={canWrite ? 8 : 7} className="text-muted-foreground">
              <ListEmpty label={i18n.employees.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          employeeSummaries.map((summary) => {
            const { employee, employments, position } = summary;
            const checked = isSelected(summary);

            return (
              <TableRow
                key={employee.id}
                data-state={checked ? "selected" : undefined}
                {...testId(testIds.employees.employee)}
              >
                {canWrite && (
                  <TableCell className="w-px">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() => onToggle(summary)}
                      {...testId(testIds.employees.select)}
                    />
                  </TableCell>
                )}
                <TableCell className="w-px">
                  <EmployeeAvatar employee={employee} />
                </TableCell>
                <TableCell className="whitespace-normal">{employee.lastName}</TableCell>
                <TableCell className="whitespace-normal">{employee.firstName}</TableCell>
                <TableCell>
                  <EmploymentStatus employments={employments} position={position} />
                </TableCell>
                <TableCell>{employee.email}</TableCell>
                <TableCell>{employee.phone}</TableCell>
                <TableCell className="w-px">
                  <EmployeeActions employee={employee} employeePath={employeePath(employee.id)} />
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
};
