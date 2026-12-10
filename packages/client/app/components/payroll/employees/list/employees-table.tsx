import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { SortableHeader } from "~/components/core/sortable-header";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { EmployeeActions } from "~/components/payroll/employees/list/employee-actions";
import { PayrollPath } from "~/navigation";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { EmploymentStatus } from "~/components/payroll/employees/list/employment-status";

export const EmployeesTable = ({
  employeeSummaries,
}: {
  employeeSummaries: Api["EmployeeSummaries"]["Client"]["EmployeeSummary"][];
}) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const employeePath = (id: string) =>
    PayrollPath.create({ organizationId: organization.id }).to({ path: `/employees/${id}` });

  return (
    <Table>
      <TableHeader>
        <TableRow>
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
            <TableCell colSpan={7} className="text-muted-foreground">
              {i18n.employees.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          employeeSummaries.map(({ employee, employments, position }) => (
            <TableRow key={employee.id}>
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
          ))
        )}
      </TableBody>
    </Table>
  );
};
