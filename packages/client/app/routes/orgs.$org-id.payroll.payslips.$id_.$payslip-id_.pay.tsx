import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.$payslip-id_.pay";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { PayPayslip } from "~/components/payroll/payslips/pay/pay-payslip";
import { useOrganization } from "~/context/contexts/organization.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/payslips/${params.id ?? ""}/${params["payslip-id"] ?? ""}`,
      }),
    label: ({ i18n }) => i18n.payslips.action.pay,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [bankRelations, payslipSummary] = await Promise.all([
    BankRelationsServer.create().listAllBankRelations(args),
    PayslipSummariesServer.create().getPayslipSummary(args),
  ]);

  return { bankRelations, payslipSummary };
};

// /orgs/:orgId/payroll/payslips/:id/:payslipId/pay
const PayPayslipPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();

  const path = PayrollPath.create({ organizationId: organization.id });

  const payslipSummary = loaderData.payslipSummary?.payslipSummary;

  if (isNullish(payslipSummary)) {
    return <Navigate to={path.to({ path: `/payslips/${params.id}` })} replace />;
  }

  const payslipPath = path.to({ path: `/payslips/${params.id}/${payslipSummary.payslip.id}` });

  return (
    <PayPayslip
      payslipSummary={payslipSummary}
      payslipPath={payslipPath}
      bankRelations={loaderData.bankRelations?.data ?? []}
    />
  );
};

export default PayPayslipPage;
