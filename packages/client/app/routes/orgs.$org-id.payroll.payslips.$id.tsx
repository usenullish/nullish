import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id";
import { Navigate, useSearchParams } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { JOB_ID_KEY } from "~/context/constants/payslips.constants";
import { Pagination } from "~/components/core/pagination";
import { BatchTotals } from "~/components/payroll/payslips/batch-totals";
import { DraftJobState } from "~/components/payroll/payslips/draft-job-state";
import { PayslipsTable } from "~/components/payroll/payslips/payslips-table";
import { Badge } from "~/ui/components/badge";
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
  const [searchParams, setSearchParams] = useSearchParams();

  const { batchSummary, payslipSummaries } = loaderData;

  const path = PayrollPath.create({ organizationId: organization.id });

  if (isNullish(batchSummary)) {
    return <Navigate to={path.to({ path: "/payslips" })} replace />;
  }

  const { batch } = batchSummary;

  const jobId = searchParams.get(JOB_ID_KEY);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <h1 className="text-xs font-medium">{formatMonth(batch.startOn)}</h1>
        <Badge variant={batch.status === BatchStatus.OPEN ? "outline" : "secondary"}>
          {i18n.core.status[batch.status]}
        </Badge>
      </div>

      {jobId !== null && (
        <DraftJobState
          key={jobId}
          batchId={batch.id}
          jobId={jobId}
          onDone={() =>
            setSearchParams(
              (previous) => {
                const params = new URLSearchParams(previous);
                params.delete(JOB_ID_KEY);
                return params;
              },
              { replace: true },
            )
          }
        />
      )}

      <PayslipsTable payslipSummaries={payslipSummaries} />

      <Pagination count={payslipSummaries.length} />

      <BatchTotals batchSummary={batchSummary} />
    </div>
  );
};

export default PayrollBatchPage;
