import { useState } from "react";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { Pagination } from "~/components/core/pagination";
import { BatchTotals } from "~/components/payroll/payslips/batch-totals";
import { usePayslipsSelection } from "~/components/payroll/payslips/_payslips-selection.hooks";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { CarryOverPayslips } from "~/components/payroll/payslips/carry-over-payslips";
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

  const { batch } = batchSummary;

  const selectableStatus =
    batch.status === BatchStatus.DRAFT ? PayslipStatus.DRAFT : PayslipStatus.ISSUED;

  const { selection, clear, toggle, toggleAll } = usePayslipsSelection({
    payslipSummaries,
    status: selectableStatus,
  });
  const [payOpen, setPayOpen] = useState(false);
  const [selectingCarryOver, setSelectingCarryOver] = useState(false);
  const [carryOverOpen, setCarryOverOpen] = useState(false);

  const endCarryOver = () => {
    clear();
    setSelectingCarryOver(false);
  };

  const path = PayrollPath.create({ organizationId: organization.id });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xs font-medium">{formatMonth(batch.startOn)}</h1>
          <Badge variant={batch.status === BatchStatus.DRAFT ? "outline" : "secondary"}>
            {i18n.payslips.status[batch.status]}
          </Badge>
        </div>

        {batch.status === BatchStatus.DRAFT && selectingCarryOver && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={selection.size === 0} onClick={() => setCarryOverOpen(true)}>
                {i18n.core.action.continue}
              </Button>
              <Button variant="outline" onClick={endCarryOver}>
                {i18n.core.action.cancel}
              </Button>
            </div>
          </WriteGuard>
        )}

        {batch.status === BatchStatus.DRAFT && !selectingCarryOver && (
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
              {batchSummary.payslips.drafts > 0 && (
                <Button variant="secondary" onClick={() => setSelectingCarryOver(true)}>
                  {i18n.payslips.action.carry_over}
                </Button>
              )}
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
        selectableStatus={selectableStatus}
        selectable={
          canWrite &&
          (batch.status === BatchStatus.ISSUED ||
            (batch.status === BatchStatus.DRAFT && selectingCarryOver))
        }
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
        onPaid={clear}
      />

      <CarryOverPayslips
        batch={batch}
        payslipIds={[...selection.keys()]}
        open={carryOverOpen}
        onOpenChange={setCarryOverOpen}
        onCarriedOver={endCarryOver}
      />
    </div>
  );
};
