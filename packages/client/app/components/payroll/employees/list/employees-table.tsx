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

export const EmployeesTable = ({
  employees,
}: {
  employees: Api["Employees"]["Client"]["GetEmployeesResponse"]["data"];
}) => {
  const { i18n } = useI18n();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <SortableHeader field="lastName" label={i18n.contacts.label.last_name} />
          <SortableHeader field="firstName" label={i18n.contacts.label.first_name} />
          <SortableHeader field="email" label={i18n.core.label.email} />
          <TableHead>{i18n.core.label.phone}</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {employees.length === 0 ? (
          <TableRow>
            <TableCell colSpan={4} className="text-muted-foreground">
              {i18n.employees.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          employees.map((employee) => (
            <TableRow key={employee.id}>
              <TableCell className="whitespace-normal">{employee.lastName}</TableCell>
              <TableCell className="whitespace-normal">{employee.firstName}</TableCell>
              <TableCell>{employee.email}</TableCell>
              <TableCell>{employee.phone}</TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
