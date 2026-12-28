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
import { insuranceKey } from "~/components/payroll/employees/insurances/_insurances";
import { useInsuranceLabel } from "~/components/payroll/employees/insurances/_insurance-label.hooks";
import {
  DeclarationEmployeeCells,
  DeclarationEmployeeHeads,
} from "~/components/payroll/reports/declaration-employee";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const InsuranceDeclarationTable = ({
  lines,
}: Pick<Api["InsuranceDeclaration"]["Client"]["GetInsuranceDeclarationResponse"], "lines">) => {
  const { i18n } = useI18n();
  const insuranceLabel = useInsuranceLabel();
  const accountingSettings = useOptionalAccountingSettings();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <DeclarationEmployeeHeads />
          <TableHead>{i18n.insurances.label.insurance}</TableHead>
          <TableHead className="text-right">
            {i18n.salary_declaration.label.insured_salary}
          </TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {lines.length === 0 ? (
          <TableRow>
            <TableCell colSpan={9} className="text-muted-foreground">
              {i18n.salary_declaration.text.empty_insurance}
            </TableCell>
          </TableRow>
        ) : (
          lines.map(({ employmentId, employee, startOn, endOn, contribution, code, base }) => (
            <TableRow
              key={`${employmentId}-${insuranceKey({ contribution, code })}`}
              {...testId(testIds.declarations.line)}
            >
              <DeclarationEmployeeCells employee={employee} startOn={startOn} endOn={endOn} />
              <TableCell className="whitespace-normal">
                {insuranceLabel({ contribution, code })}
              </TableCell>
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
