import type { Route } from "./+types/orgs.$org-id_._wizard._subscription.payroll.payslips.new";
import { GeneratePayslipsMonth } from "~/components/payroll/payslips/generate/generate-payslips-month";
import { useOrganization } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";

export const loader = async (args: Route.LoaderArgs) => {
  const [accountingSettings, draftBatchSummaries] = await Promise.all([
    AccountingSettingsServer.create().listAll(args),
    BatchSummariesServer.create().listDraftBatchSummaries(args),
  ]);

  return {
    accountingSettings: accountingSettings?.data[0],
    draftBatchSummary: draftBatchSummaries?.data[0],
  };
};

// /orgs/:orgId/payroll/payslips/new
const GeneratePayslipsPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  return (
    <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
      <GeneratePayslipsMonth
        organizationId={organization.id}
        draftBatchSummary={loaderData.draftBatchSummary}
      />
    </AccountingSettingsContext.Provider>
  );
};

export default GeneratePayslipsPage;
