import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.payslips.$id.finalize";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { FinalizePayslipsWizard } from "~/components/payroll/payslips/finalize/finalize-payslips-wizard";
import { payslipsPath } from "~/components/payroll/payslips/generate/generate-payslips-step";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { useOrganization } from "~/context/contexts/organization.context";

export const loader = async (args: Route.LoaderArgs) => {
  const batchSummary = await BatchSummariesServer.create().getBatchSummary(args);

  return {
    batchSummary: batchSummary?.batchSummary,
  };
};

// /orgs/:orgId/payroll/payslips/:id/finalize
const FinalizePayslipsPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const { batchSummary } = loaderData;

  if (isNullish(batchSummary)) {
    return <Navigate to={payslipsPath({ organizationId: organization.id })} replace />;
  }

  return <FinalizePayslipsWizard organizationId={organization.id} batchSummary={batchSummary} />;
};

export default FinalizePayslipsPage;
