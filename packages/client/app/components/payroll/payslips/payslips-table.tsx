import type { Api } from "@usenullish/nullish-schema/server";
import { PayslipStatus } from "@usenullish/nullish-schema/db";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ListEmpty } from "~/components/core/list-empty";
import { Badge } from "~/ui/components/badge";
import { Amount } from "~/components/core/amount";
import { SortableHeader } from "~/components/core/sortable-header";
import { PayslipActions } from "~/components/payroll/payslips/payslip-actions";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { Checkbox } from "~/ui/components/checkbox";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];

export const PayslipsTable = ({
  payslipSummaries,
  selectable,
  selectableStatuses,
  selection,
  onToggle,
  onToggleAll,
}: {
  payslipSummaries: PayslipSummary[];
  selectable: boolean;
  selectableStatuses: PayslipSummary["payslip"]["status"][];
  selection: ReadonlyMap<PayslipSummary["payslip"]["id"], PayslipSummary>;
  onToggle: (summary: PayslipSummary) => void;
  onToggleAll: (checked: boolean) => void;
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();

  const selectables = payslipSummaries.filter(({ payslip }) =>
    selectableStatuses.includes(payslip.status),
  );

  const isSelected = ({ payslip: { id } }: PayslipSummary) => selection.has(id);

  const allSelected = selectables.length > 0 && selectables.every(isSelected);
  const someSelected = selectables.some(isSelected);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          {selectable && (
            <TableHead className="w-px">
              <Checkbox
                checked={allSelected}
                indeterminate={someSelected && !allSelected}
                disabled={selectables.length === 0}
                onCheckedChange={onToggleAll}
                {...testId(testIds.payslips.selectAll)}
              />
            </TableHead>
          )}
          <TableHead>{i18n.payslips.label.employee}</TableHead>
          <SortableHeader field="startOn" label={i18n.payslips.label.dates} />
          <SortableHeader field="currency" label={i18n.core.label.currency} />
          <TableHead className="text-right">{i18n.payslips.label.gross}</TableHead>
          <TableHead className="text-right">{i18n.payslips.label.to_pay}</TableHead>
          <SortableHeader field="status" label={i18n.core.label.status} />
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {payslipSummaries.length === 0 ? (
          <TableRow>
            <TableCell colSpan={selectable ? 8 : 7} className="text-muted-foreground">
              <ListEmpty label={i18n.payslips.text.empty} />
            </TableCell>
          </TableRow>
        ) : (
          payslipSummaries.map((summary) => {
            const { payslip, employee, aggregates } = summary;
            const checked = isSelected(summary);

            return (
              <TableRow
                key={payslip.id}
                data-state={checked ? "selected" : undefined}
                {...testId(testIds.payslips.payslip)}
              >
                {selectable && (
                  <TableCell className="w-px">
                    <Checkbox
                      checked={checked}
                      disabled={!selectableStatuses.includes(payslip.status)}
                      onCheckedChange={() => onToggle(summary)}
                      {...testId(testIds.payslips.select)}
                    />
                  </TableCell>
                )}
                <TableCell className="whitespace-normal">
                  {employee.firstName} {employee.lastName}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatDate(payslip.startOn)} – {formatDate(payslip.endOn)}
                </TableCell>
                <TableCell>{payslip.currency}</TableCell>
                <TableCell className="text-right tabular-nums">
                  <Amount amount={aggregates.grossAmount} currencyCode={payslip.currency} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  <Amount amount={aggregates.toPayAmount} currencyCode={payslip.currency} />
                </TableCell>
                <TableCell>
                  <Badge variant={payslip.status === PayslipStatus.DRAFT ? "outline" : "secondary"}>
                    {i18n.payslips.status[payslip.status]}
                  </Badge>
                </TableCell>
                <TableCell className="w-px">
                  <PayslipActions payslip={payslip} />
                </TableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </Table>
  );
};
