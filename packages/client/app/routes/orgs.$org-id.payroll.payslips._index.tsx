import type { Route } from "./+types/orgs.$org-id.payroll.payslips._index";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { ListPage } from "~/components/core/list-page";
import { Pagination } from "~/components/core/pagination";
import { BatchesTable } from "~/components/payroll/payslips/batches-table";
import { BatchesToolbar } from "~/components/payroll/payslips/batches-toolbar";

export const loader = async (args: Route.LoaderArgs) => {
  return await BatchSummariesServer.create().listBatchSummaries(args);
};

// /orgs/:orgId/payroll/payslips
const PayrollPayslipsPage = ({ loaderData }: Route.ComponentProps) => {
  const batchSummaries = loaderData?.data ?? [];

  return (
    <ListPage>
      <BatchesToolbar />

      <BatchesTable batchSummaries={batchSummaries} />

      <Pagination count={batchSummaries.length} total={loaderData?.pagination?.total} />
    </ListPage>
  );
};

export default PayrollPayslipsPage;
