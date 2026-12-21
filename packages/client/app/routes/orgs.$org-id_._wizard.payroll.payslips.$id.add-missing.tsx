import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.payslips.$id.add-missing";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { GeneratePayslipsWizard } from "~/components/payroll/payslips/generate/generate-payslips-wizard";
import { payslipsPath } from "~/components/payroll/payslips/generate/generate-payslips-step";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [batchSummary, accountingSettings] = await Promise.all([
    BatchSummariesServer.create().getBatchSummary(args),
    AccountingSettingsServer.create().listAll(args),
  ]);

  return {
    batch: batchSummary?.batchSummary?.batch,
    accountingSettings: accountingSettings?.data[0],
  };
};

// /orgs/:orgId/payroll/payslips/:id/add-missing
const AddMissingPayslipsPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const { batch } = loaderData;

  if (isNullish(batch)) {
    return <Navigate to={payslipsPath({ organizationId: organization.id })} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
        <GeneratePayslipsWizard organizationId={organization.id} batch={batch} mode="add-missing" />
      </AccountingSettingsContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default AddMissingPayslipsPage;
