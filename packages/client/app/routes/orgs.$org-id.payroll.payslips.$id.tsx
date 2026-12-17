import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id";
import { Navigate } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { BatchSummariesServer } from "~/context/server/batch-summaries.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { useOrganization } from "~/context/contexts/organization.context";
import { BatchPayslips } from "~/components/payroll/payslips/batch-payslips";
import { PayrollPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  const [batchSummary, payslipSummaries, bankRelations] = await Promise.all([
    BatchSummariesServer.create().getBatchSummary(args),
    PayslipSummariesServer.create().listPayslipSummariesByBatchId(args),
    BankRelationsServer.create().listAllBankRelations(args),
  ]);

  return {
    batchSummary: batchSummary?.batchSummary,
    payslipSummaries: payslipSummaries?.data ?? [],
    bankRelations: bankRelations?.data ?? [],
  };
};

// /orgs/:orgId/payroll/payslips/:id
const PayrollBatchPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();

  const { batchSummary, payslipSummaries, bankRelations } = loaderData;

  if (isNullish(batchSummary)) {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId: organization.id }).to({ path: "/payslips" })}
        replace
      />
    );
  }

  return (
    <BatchPayslips
      batchSummary={batchSummary}
      payslipSummaries={payslipSummaries}
      bankRelations={bankRelations}
    />
  );
};

export default PayrollBatchPage;
