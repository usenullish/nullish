import type { Api } from "@usenullish/nullish-schema/server";
import { TableCell, TableHead } from "~/ui/components/table";
import { SortableHeader } from "~/components/core/sortable-header";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

type InsuranceDeclarationLine =
  Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationResponse"]["lines"][number];

export const DeclarationEmployeeHeads = () => {
  const { i18n } = useI18n();

  return (
    <>
      <TableHead className="w-px" />
      <SortableHeader field="lastName" label={i18n.contacts.label.last_name} />
      <SortableHeader field="firstName" label={i18n.contacts.label.first_name} />
      <SortableHeader
        field="socialInsuranceNumber"
        label={i18n.employees.label.social_insurance_number}
      />
      <SortableHeader field="bornOn" label={i18n.employees.label.born_on} />
      <TableHead>{i18n.salary_declaration.label.start_on}</TableHead>
      <TableHead>{i18n.salary_declaration.label.end_on}</TableHead>
    </>
  );
};

export const DeclarationEmployeeCells = ({
  employee,
  startOn,
  endOn,
}: Pick<InsuranceDeclarationLine, "employee" | "startOn" | "endOn">) => {
  const formatDate = useFormatDate();

  return (
    <>
      <TableCell className="w-px">
        <EmployeeAvatar employee={employee} />
      </TableCell>
      <TableCell className="whitespace-normal">{employee.lastName}</TableCell>
      <TableCell className="whitespace-normal">{employee.firstName}</TableCell>
      <TableCell className="tabular-nums">{employee.socialInsuranceNumber}</TableCell>
      <TableCell className="tabular-nums">{formatDate(employee.bornOn)}</TableCell>
      <TableCell className="tabular-nums">{formatDate(startOn)}</TableCell>
      <TableCell className="tabular-nums">{formatDate(endOn)}</TableCell>
    </>
  );
};
