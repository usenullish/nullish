import type { Api } from "@usenullish/nullish-schema/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { Amount } from "~/components/core/amount";
import { SortableHeader } from "~/components/core/sortable-header";
import { EmployeeAvatar } from "~/components/payroll/employees/employee-avatar";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const SalaryDeclarationTable = ({
  lines,
}: Pick<Api["SalaryDeclaration"]["Client"]["GetSalaryDeclarationResponse"], "lines">) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();
  const accountingSettings = useAccountingSettings();

  return (
    <Table>
      <TableHeader>
        <TableRow>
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
          <TableHead className="text-right">{i18n.salary_declaration.label.salary}</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {lines.length === 0 ? (
          <TableRow>
            <TableCell colSpan={8} className="text-muted-foreground">
              {i18n.salary_declaration.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          lines.map(({ employmentId, employee, startOn, endOn, afterRetirement, base }) => (
            <TableRow key={`${employmentId}-${afterRetirement}`}>
              <TableCell className="w-px">
                <EmployeeAvatar employee={employee} />
              </TableCell>
              <TableCell className="whitespace-normal">{employee.lastName}</TableCell>
              <TableCell className="whitespace-normal">{employee.firstName}</TableCell>
              <TableCell className="tabular-nums">{employee.socialInsuranceNumber}</TableCell>
              <TableCell className="tabular-nums">{formatDate(employee.bornOn)}</TableCell>
              <TableCell className="tabular-nums">{formatDate(startOn)}</TableCell>
              <TableCell className="tabular-nums">{formatDate(endOn)}</TableCell>
              <TableCell className="text-right tabular-nums">
                <Amount amount={base} currencyCode={accountingSettings?.baseCurrency} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
