import { useState } from "react";
import { Link } from "react-router";
import type { Api } from "@usenullish/nullish-schema/server";
import { BatchStatus, PayslipStatus } from "@usenullish/nullish-schema/db";
import { useOrganization } from "~/context/contexts/organization.context";
import { useCanWrite } from "~/context/hooks/memberships.hooks";
import { MoreActions } from "~/components/core/more-actions";
import { Pagination } from "~/components/core/pagination";
import { BatchTotals } from "~/components/payroll/payslips/batch-totals";
import { usePayslipsSelection } from "~/components/payroll/payslips/_payslips-selection.hooks";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { CarryOverPayslips } from "~/components/payroll/payslips/carry-over-payslips";
import { PayPayslips } from "~/components/payroll/payslips/pay/pay-payslips";
import { PrintPayslips } from "~/components/payroll/payslips/print/print-payslips";
import { Badge } from "~/ui/components/badge";
import { Button } from "~/ui/components/button";
import { DropdownMenuItem } from "~/ui/components/dropdown-menu";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { PayrollPath } from "~/navigation";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type PayslipSummary = Api["PayslipSummaries"]["Client"]["PayslipSummary"];

export const BatchPayslips = ({
  batchSummary,
  payslipSummaries,
  total,
  bankRelations,
  templates,
  contents,
}: {
  batchSummary: Api["BatchSummaries"]["Client"]["BatchSummary"];
  payslipSummaries: PayslipSummary[];
  total?: number;
  bankRelations: Api["BankRelations"]["Client"]["GetBankRelationsResponse"]["data"];
  templates: Api["DocumentTemplates"]["Client"]["GetDocumentTemplatesResponse"]["data"];
  contents: Api["TemplateContents"]["Client"]["GetTemplateContentsResponse"]["data"];
}) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const organization = useOrganization();
  const canWrite = useCanWrite({ organizationId: organization.id });

  const { batch } = batchSummary;

  const [selectingPrint, setSelectingPrint] = useState(false);

  const selectableStatuses =
    batch.status === BatchStatus.DRAFT && !selectingPrint
      ? [PayslipStatus.DRAFT]
      : Object.values(PayslipStatus);

  const { selection, clear, toggle, toggleAll } = usePayslipsSelection({
    payslipSummaries,
    statuses: selectableStatuses,
  });
  const [payOpen, setPayOpen] = useState(false);
  const [selectingCarryOver, setSelectingCarryOver] = useState(false);
  const [carryOverOpen, setCarryOverOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);

  const endCarryOver = () => {
    clear();
    setSelectingCarryOver(false);
  };

  const endPrint = () => {
    clear();
    setSelectingPrint(false);
  };

  const onPrinted = () => {
    if (selectingPrint) {
      endPrint();
    }
  };

  const path = PayrollPath.create({ organizationId: organization.id });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xs font-medium">{formatMonth(batch.startOn)}</h1>
          <Badge
            variant={batch.status === BatchStatus.DRAFT ? "outline" : "secondary"}
            {...testId(testIds.batches.status)}
          >
            {i18n.payslips.status[batch.status]}
          </Badge>
        </div>

        {selectingPrint && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={selection.size === 0}
                onClick={() => setPrintOpen(true)}
                {...testId(testIds.batches.continue)}
              >
                {i18n.core.action.continue}
              </Button>
              <Button variant="outline" onClick={endPrint}>
                {i18n.core.action.cancel}
              </Button>
            </div>
          </WriteGuard>
        )}

        {batch.status === BatchStatus.DRAFT && selectingCarryOver && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={selection.size === 0}
                onClick={() => setCarryOverOpen(true)}
                {...testId(testIds.batches.continue)}
              >
                {i18n.core.action.continue}
              </Button>
              <Button variant="outline" onClick={endCarryOver}>
                {i18n.core.action.cancel}
              </Button>
            </div>
          </WriteGuard>
        )}

        {batch.status === BatchStatus.DRAFT && !selectingCarryOver && !selectingPrint && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              {batchSummary.payslips.drafts > 0 && (
                <Button
                  nativeButton={false}
                  render={<Link to={path.to({ path: `/payslips/${batch.id}/finalize` })} />}
                  {...testId(testIds.batches.finalize)}
                >
                  {i18n.payslips.action.finalize}
                </Button>
              )}
              <MoreActions testId={testIds.batches.moreActions}>
                <DropdownMenuItem
                  render={<Link to={path.to({ path: `/payslips/${batch.id}/add-missing` })} />}
                  {...testId(testIds.batches.addMissing)}
                >
                  {i18n.payslips.action.add_missing_payslips}
                </DropdownMenuItem>
                {batchSummary.payslips.drafts > 0 && (
                  <DropdownMenuItem
                    onClick={() => setSelectingCarryOver(true)}
                    {...testId(testIds.batches.carryOver)}
                  >
                    {i18n.payslips.action.carry_over}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onClick={() =>
                    payslipSummaries.length === 0 ? setPrintOpen(true) : setSelectingPrint(true)
                  }
                  {...testId(testIds.batches.print)}
                >
                  {i18n.payslips.action.print}
                </DropdownMenuItem>
              </MoreActions>
            </div>
          </WriteGuard>
        )}

        {batch.status !== BatchStatus.DRAFT && (
          <WriteGuard>
            <div className="flex flex-wrap items-center gap-2">
              {batch.status === BatchStatus.ISSUED && (
                <Button onClick={() => setPayOpen(true)} {...testId(testIds.batches.pay)}>
                  {i18n.payslips.action.pay}
                </Button>
              )}
              <Button
                variant="secondary"
                disabled={payslipSummaries.length === 0}
                onClick={() => setPrintOpen(true)}
                {...testId(testIds.batches.print)}
              >
                {i18n.payslips.action.print}
              </Button>
            </div>
          </WriteGuard>
        )}
      </div>

      <PayslipsTable
        payslipSummaries={payslipSummaries}
        selectableStatuses={selectableStatuses}
        selectable={
          canWrite && (batch.status !== BatchStatus.DRAFT || selectingCarryOver || selectingPrint)
        }
        selection={selection}
        onToggle={toggle}
        onToggleAll={toggleAll}
      />

      <Pagination count={payslipSummaries.length} total={total} />

      <BatchTotals batchSummary={batchSummary} />

      <PayPayslips
        batch={batch}
        payslipSummaries={[...selection.values()].filter(
          ({ payslip }) => payslip.status === PayslipStatus.ISSUED,
        )}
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

      <PrintPayslips
        batch={batch}
        payslipIds={[...selection.keys()]}
        templates={templates}
        contents={contents}
        open={printOpen}
        onOpenChange={setPrintOpen}
        onPrinted={onPrinted}
      />
    </div>
  );
};
