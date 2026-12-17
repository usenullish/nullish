import { startTransition, useCallback, useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { Pagination } from "~/components/core/pagination";
import { BatchTotals } from "~/components/payroll/payslips/batch-totals";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { PayPayslips } from "~/components/payroll/payslips/pay/pay-payslips";
import { Badge } from "~/ui/components/badge";
import { Button } from "~/ui/components/button";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { PayrollPath } from "~/navigation";

type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];

export const BatchPayslips = ({
  batchSummary,
  payslipSummaries,
  bankRelations,
}: {
  batchSummary: Api["BatchSummaries"]["Client"]["BatchSummary"];
  payslipSummaries: PayslipSummary[];
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const organization = useOrganization();
  const canWrite = useCanWrite({ organizationId: organization.id });

  const [selection, setSelection] = useState<
    ReadonlyMap<PayslipSummary["payslip"]["id"], PayslipSummary>
  >(() => new Map());
  const [payOpen, setPayOpen] = useState(false);

  const onPaid = useCallback(() => startTransition(() => setSelection(new Map())), []);

  const { batch } = batchSummary;

  const path = PayrollPath.create({ organizationId: organization.id });

  const toggle = (summary: PayslipSummary) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        if (next.has(summary.payslip.id)) {
          next.delete(summary.payslip.id);
        } else {
          next.set(summary.payslip.id, summary);
        }
        return next;
      }),
    );

  const toggleAll = (checked: boolean) =>
    startTransition(() =>
      setSelection((current) => {
        const next = new Map(current);
        payslipSummaries
          .filter(({ payslip }) => payslip.status === PayslipStatus.ISSUED)
          .forEach((summary) =>
            checked ? next.set(summary.payslip.id, summary) : next.delete(summary.payslip.id),
          );
        return next;
      }),
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xs font-medium">{formatMonth(batch.startOn)}</h1>
          <Badge variant={batch.status === BatchStatus.DRAFT ? "outline" : "secondary"}>
            {i18n.payslips.status[batch.status]}
          </Badge>
        </div>

        {batch.status === BatchStatus.DRAFT && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              {batchSummary.payslips.drafts > 0 && (
                <Button
                  nativeButton={false}
                  render={<Link to={path.to({ path: `/payslips/${batch.id}/finalize` })} />}
                >
                  {i18n.payslips.action.finalize}
                </Button>
              )}
              <Button
                variant="secondary"
                nativeButton={false}
                render={<Link to={path.to({ path: `/payslips/${batch.id}/add-missing` })} />}
              >
                <Plus />
                {i18n.payslips.action.add_missing_payslips}
              </Button>
            </div>
          </WriteGuard>
        )}

        {batch.status === BatchStatus.ISSUED && (
          <WriteGuard>
            <Button onClick={() => setPayOpen(true)}>{i18n.payslips.action.pay}</Button>
          </WriteGuard>
        )}
      </div>

      <PayslipsTable
        payslipSummaries={payslipSummaries}
        selectable={canWrite && batch.status === BatchStatus.ISSUED}
        selection={selection}
        onToggle={toggle}
        onToggleAll={toggleAll}
      />

      <Pagination count={payslipSummaries.length} />

      <BatchTotals batchSummary={batchSummary} />

      <PayPayslips
        batch={batch}
        payslipSummaries={[...selection.values()]}
        bankRelations={bankRelations}
        open={payOpen}
        onOpenChange={setPayOpen}
        onPaid={onPaid}
      />
    </div>
  );
};
