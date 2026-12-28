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
import {
  DeclarationEmployeeCells,
  DeclarationEmployeeHeads,
} from "~/components/payroll/reports/declaration-employee";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const SalaryDeclarationTable = ({
  lines,
}: Pick<Api["SalaryDeclaration"]["Client"]["GetSalaryDeclarationResponse"], "lines">) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <DeclarationEmployeeHeads />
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
            <TableRow
              key={`${employmentId}-${afterRetirement}`}
              {...testId(testIds.declarations.line)}
            >
              <DeclarationEmployeeCells employee={employee} startOn={startOn} endOn={endOn} />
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
