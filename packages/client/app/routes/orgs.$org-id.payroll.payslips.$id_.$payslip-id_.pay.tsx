import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.$payslip-id_.pay";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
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
    label: ({ i18n }) => i18n.payslips.text.pay_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const bankRelations = await BankRelationsServer.create().listAllBankRelations(args);

  return { bankRelations };
};

// /orgs/:orgId/payroll/payslips/:id/:payslipId/pay
const PayPayslipPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();

  return (
    <PayPayslip
      payslipId={params["payslip-id"]}
      payslipPath={PayrollPath.create({ organizationId: organization.id }).to({
        path: `/payslips/${params.id}/${params["payslip-id"]}`,
      })}
      bankRelations={loaderData.bankRelations?.data ?? []}
    />
  );
};

export default PayPayslipPage;
