import type { Route } from "./+types/orgs.$org-id.payroll.payslips._index";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { BatchStatus } from "@usenullish/nullish-schema/db";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { Pagination } from "~/components/core/pagination";
import { FilterSelect, ListFilters } from "~/components/core/list-filters";
import { BatchesTable } from "~/components/payroll/payslips/batches-table";
import { Button } from "~/ui/components/button";
import { useI18n } from "~/kit/i18n/i18n.context";
import { PayrollPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await BatchSummariesServer.create().listBatchSummaries(args);
};

// /orgs/:orgId/payroll/payslips
const PayrollPayslipsPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const organization = useOrganization();

  const batchSummaries = loaderData?.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ListFilters>
          <FilterSelect
            name="status"
            label={i18n.core.label.status}
            options={Object.values(BatchStatus).map((value) => ({
              value,
              label: i18n.payslips.status[value],
            }))}
          />
        </ListFilters>

        <WriteGuard>
          <Button
            nativeButton={false}
            render={
              <Link
                to={PayrollPath.create({ organizationId: organization.id }).to({
                  path: "/payslips/new",
                })}
              />
            }
          >
            <Plus />
            {i18n.payslips.action.create}
          </Button>
        </WriteGuard>
      </div>

      <BatchesTable batchSummaries={batchSummaries} />

      <Pagination count={batchSummaries.length} />
    </div>
  );
};

export default PayrollPayslipsPage;
