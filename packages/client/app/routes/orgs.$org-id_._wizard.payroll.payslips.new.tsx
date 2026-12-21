import type { Route } from "./+types/orgs.$org-id_._wizard.payroll.payslips.new";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { GeneratePayslipsMonth } from "~/components/payroll/payslips/generate/generate-payslips-month";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const accountingSettings = await AccountingSettingsServer.create().listAll(args);

  return { accountingSettings: accountingSettings?.data[0] };
};

// /orgs/:orgId/payroll/payslips/new
const GeneratePayslipsPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
        <GeneratePayslipsMonth organizationId={organization.id} />
      </AccountingSettingsContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default GeneratePayslipsPage;
