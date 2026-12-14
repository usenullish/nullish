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
import { Badge } from "~/ui/components/badge";
import { Amount } from "~/components/core/amount";
import { SortableHeader } from "~/components/core/sortable-header";
import { PayslipActions } from "~/components/payroll/payslips/payslip-actions";
import { useFormatDate } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";

export const PayslipsTable = ({
  payslipSummaries,
}: {
  payslipSummaries: Api["PayslipSummaries"]["Client"]["PayslipSummary"][];
}) => {
  const { i18n } = useI18n();
  const formatDate = useFormatDate();

  return (
    <Table>
      <TableHeader>
        <TableRow>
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
            <TableCell colSpan={7} className="text-muted-foreground">
              {i18n.payslips.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          payslipSummaries.map(({ payslip, employee, aggregates }) => (
            <TableRow key={payslip.id}>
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
          ))
        )}
      </TableBody>
    </Table>
  );
};
