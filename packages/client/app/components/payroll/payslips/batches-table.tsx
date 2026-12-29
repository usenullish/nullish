import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus } from "@usenullish/nullish-schema/db";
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
import { SortableHeader } from "~/components/core/sortable-header";
import { Amount } from "~/components/core/amount";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useScrollTopOnSearch } from "~/kit/router/scroll-top.hooks";
import { BatchActions } from "~/components/payroll/payslips/batch-actions";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const BatchesTable = ({
  batchSummaries,
}: {
  batchSummaries: Api["BatchSummaries"]["Client"]["BatchSummary"][];
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();

  const containerRef = useScrollTopOnSearch();

  return (
    <Table containerRef={containerRef}>
      <TableHeader>
        <TableRow>
          <SortableHeader field="startOn" label={i18n.payslips.label.month} />
          <SortableHeader field="status" label={i18n.core.label.status} />
          <TableHead className="text-right">{i18n.payslips.label.payslips}</TableHead>
          <TableHead className="text-right">{i18n.payslips.label.gross}</TableHead>
          <TableHead className="text-right">{i18n.payslips.label.to_pay}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {batchSummaries.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-muted-foreground">
              <ListEmpty label={i18n.payslips.text.batches_empty} />
            </TableCell>
          </TableRow>
        ) : (
          batchSummaries.map(({ batch, payslips, baseCurrency, totals }) => (
            <TableRow key={batch.id} {...testId(testIds.batches.batch)}>
              <TableCell>{formatMonth(batch.startOn)}</TableCell>
              <TableCell>
                <Badge variant={batch.status === BatchStatus.DRAFT ? "outline" : "secondary"}>
                  {i18n.payslips.status[batch.status]}
                </Badge>
              </TableCell>
              <TableCell className="text-right tabular-nums">{payslips.count}</TableCell>
              <TableCell className="text-right tabular-nums">
                <Amount amount={totals.gross} currencyCode={baseCurrency} />
              </TableCell>
              <TableCell className="text-right tabular-nums">
                <Amount amount={totals.toPay} currencyCode={baseCurrency} />
              </TableCell>
              <TableCell className="w-px">
                <BatchActions batch={batch} payslips={payslips} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
