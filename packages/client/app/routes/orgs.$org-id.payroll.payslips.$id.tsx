import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id";
import { Link, Navigate } from "react-router";
import { Plus } from "lucide-react";
import { isNullish } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { Pagination } from "~/components/core/pagination";
import { BatchTotals } from "~/components/payroll/payslips/batch-totals";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { Badge } from "~/ui/components/badge";
import { Button } from "~/ui/components/button";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { useI18n } from "~/kit/i18n/i18n.context";
import { useFormatMonth } from "~/kit/format/date.hooks";
import { PayrollPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [batchSummary, payslipSummaries] = await Promise.all([
    BatchSummariesServer.create().getBatchSummary(args),
    PayslipSummariesServer.create().listPayslipSummariesByBatchId(args),
  ]);

  return {
    batchSummary: batchSummary?.batchSummary,
    payslipSummaries: payslipSummaries?.data ?? [],
  };
};

// /orgs/:orgId/payroll/payslips/:id
const PayrollBatchPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const formatMonth = useFormatMonth();
  const organization = useOrganization();

  const { batchSummary, payslipSummaries } = loaderData;

  const path = PayrollPath.create({ organizationId: organization.id });

  if (isNullish(batchSummary)) {
    return <Navigate to={path.to({ path: "/payslips" })} replace />;
  }

  const { batch } = batchSummary;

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
            <Button
              nativeButton={false}
              render={<Link to={path.to({ path: `/payslips/${batch.id}/pay` })} />}
            >
              {i18n.payslips.action.pay}
            </Button>
          </WriteGuard>
        )}
      </div>

      <PayslipsTable payslipSummaries={payslipSummaries} />

      <Pagination count={payslipSummaries.length} />

      <BatchTotals batchSummary={batchSummary} />
    </div>
  );
};

export default PayrollBatchPage;
