import type { Route } from "./+types/orgs.$org-id_.payroll.payslips.$id.pay";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { PayPayslipsWizard } from "~/components/payroll/payslips/pay/pay-payslips-wizard";
import { payslipsPath } from "~/components/payroll/payslips/generate/generate-payslips-step";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { AccountingSettingsServer } from "~/context/server/accounting+settings.server";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [batchSummary, payslipSummaries, bankRelations, accountingSettings] = await Promise.all([
    BatchSummariesServer.create().getBatchSummary(args),
    PayslipSummariesServer.create().listPayslipSummariesToPayByBatchId(args),
    BankRelationsServer.create().listAllBankRelations(args),
    AccountingSettingsServer.create().listAll(args),
  ]);

  return {
    batch: batchSummary?.batchSummary?.batch,
    payslipSummaries: payslipSummaries?.data ?? [],
    bankRelations: bankRelations?.data ?? [],
    accountingSettings: accountingSettings?.data[0],
  };
};

// /orgs/:orgId/payroll/payslips/:id/pay
const PayPayslipsPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const { batch, payslipSummaries, bankRelations, accountingSettings } = loaderData;

  if (isNullish(batch)) {
    return <Navigate to={payslipsPath({ organizationId: organization.id })} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <AccountingSettingsContext.Provider value={accountingSettings}>
        <PayPayslipsWizard
          organizationId={organization.id}
          batch={batch}
          payslipSummaries={payslipSummaries}
          bankRelations={bankRelations}
        />
      </AccountingSettingsContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default PayPayslipsPage;
