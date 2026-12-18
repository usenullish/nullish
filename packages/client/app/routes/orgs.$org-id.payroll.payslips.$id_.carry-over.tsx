import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.carry-over";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { CarryOverPayslips } from "~/components/payroll/payslips/carry-over-payslips";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/payslips" }),
    label: ({ i18n }) => i18n.payslips.action.carry_over,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [batchSummary, payslipSummaries] = await Promise.all([
    BatchSummariesServer.create().getBatchSummary(args),
    PayslipSummariesServer.create().listPayslipSummariesByBatchId(args),
  ]);

  return {
    batch: batchSummary?.batchSummary?.batch,
    payslipSummaries: payslipSummaries?.data ?? [],
  };
};

// /orgs/:orgId/payroll/payslips/:id/carry-over
const CarryOverPayslipsPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const { batch, payslipSummaries } = loaderData;

  if (isNullish(batch)) {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId: organization.id }).to({ path: "/payslips" })}
        replace
      />
    );
  }

  return <CarryOverPayslips batch={batch} payslipSummaries={payslipSummaries} />;
};

export default CarryOverPayslipsPage;
