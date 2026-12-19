import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.$payslip-id_.pdf";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { loadPdfTemplates } from "~/context/loaders/pdf-templates.loader.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { PrintPayslip } from "~/components/payroll/payslips/print/print-payslip";
import { useOrganization } from "~/context/contexts/organization.context";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/payslips/${params.id ?? ""}/${params["payslip-id"] ?? ""}`,
      }),
    label: ({ i18n }) => i18n.payslips.text.print,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [{ templates, contents }, payslipSummary] = await Promise.all([
    loadPdfTemplates(args),
    PayslipSummariesServer.create().getPayslipSummary(args),
  ]);

  return { templates, contents, payslipSummary };
};

// /orgs/:orgId/payroll/payslips/:id/:payslipId/pdf
const PrintPayslipPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();

  const payslipSummary = loaderData.payslipSummary?.payslipSummary;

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

  return (
    <PrintPayslip
      payslipSummary={payslipSummary}
      templates={loaderData.templates?.data ?? []}
      contents={loaderData.contents?.data ?? []}
    />
  );
};

export default PrintPayslipPage;
