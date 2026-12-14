import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Amount } from "~/components/core/amount";
import { Pagination } from "~/components/core/pagination";
import { SortableHeader } from "~/components/core/sortable-header";
import type { WageTypeSummary } from "~/components/payroll/employees/wages/wage-fields";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useWageTypeLabel } from "~/kit/data/wage-types.hooks";

type PayslipLine = Api["PayslipLines"]["Client"]["PayslipLine"];

export const PayslipLinesTable = ({
  lines,
  currency,
  wageTypes,
}: {
  lines: PayslipLine[];
  currency: Api["PayslipSummaries"]["Client"]["PayslipSummary"]["payslip"]["currency"];
  wageTypes: WageTypeSummary[];
}) => {
  const { i18n } = useI18n();
  const wageTypeLabel = useWageTypeLabel();

  const wageTypeOf = ({ wageTypeId }: PayslipLine): string => {
    const summary = wageTypes.find(({ wageType: { id } }) => id === wageTypeId);

    return nonNullish(summary) ? wageTypeLabel(summary.wageType) : "";
  };

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xs font-medium">{i18n.lines.text.title}</h2>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{i18n.wages.label.wage_type}</TableHead>
            <SortableHeader field="quantity" label={i18n.lines.label.quantity} />
            <SortableHeader field="unitPrice" label={i18n.lines.label.unit_price} />
            <TableHead className="text-right">{i18n.lines.label.amount}</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {lines.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-muted-foreground">
                {i18n.lines.text.empty}
              </TableCell>
            </TableRow>
          ) : (
            lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell>{wageTypeOf(line)}</TableCell>
                <TableCell className="tabular-nums">{line.quantity}</TableCell>
                <TableCell className="tabular-nums">
                  <Amount amount={line.unitPrice} currencyCode={currency} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <Amount amount={line.amount} currencyCode={currency} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Pagination count={lines.length} />
    </div>
  );
};
