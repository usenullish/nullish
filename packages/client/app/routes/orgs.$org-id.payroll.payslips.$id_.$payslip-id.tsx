import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.$payslip-id";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { PayslipDetails } from "~/components/payroll/payslips/payslip-details";
import { useOrganization } from "~/context/contexts/organization.context";
import { PayrollPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({ path: `/payslips/${params.id ?? ""}` }),
    label: ({ i18n }) => i18n.payslips.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return await PayslipSummariesServer.create().getPayslipSummary(args);
};

// /orgs/:orgId/payroll/payslips/:id/:payslipId
const PayslipPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();

  const payslipSummary = loaderData?.payslipSummary;

  if (isNullish(payslipSummary)) {
    return (
      <Navigate
        to={PayrollPath.create({ organizationId: organization.id }).to({
          path: `/payslips/${params.id}`,
        })}
        replace
      />
    );
  }

  return <PayslipDetails payslipSummary={payslipSummary} />;
};

export default PayslipPage;
