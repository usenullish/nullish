import type { Route } from "./+types/orgs.$org-id.payroll.payslips.$id_.$payslip-id_.individual-contributions.$contribution-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { PayslipContributionEdit } from "~/components/payroll/payslips/payslip-contribution-edit";
import { PayslipIndividualContributionsServer } from "~/context/server/payslip-individual-contributions.server";
import { PayslipSummariesServer } from "~/context/server/batches+payslip-summaries.server";
import { buildUsePayslipIndividualContributionEditAction } from "~/context/form/payslip-contribution-edit.form";
import { useOrganization } from "~/context/contexts/organization.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      PayrollPath.create({ organizationId }).to({
        path: `/payslips/${params.id ?? ""}/${params["payslip-id"] ?? ""}`,
      }),
    label: ({ i18n }) => i18n.payslip_contributions.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [contribution, payslipSummary] = await Promise.all([
    PayslipIndividualContributionsServer.create().getPayslipIndividualContribution(args),
    PayslipSummariesServer.create().getPayslipSummary(args),
  ]);

  return { contribution, payslipSummary };
};

// /orgs/:orgId/payroll/payslips/:id/:payslipId/individual-contributions/:contributionId/edit
const PayslipIndividualContributionEditPage = ({ loaderData, params }: Route.ComponentProps) => {
  const organization = useOrganization();
  const { i18n } = useI18n();

  const payslipPath = PayrollPath.create({ organizationId: organization.id }).to({
    path: `/payslips/${params.id}/${params["payslip-id"]}`,
  });

  const contribution = loaderData.contribution?.contribution;
  const payslipSummary = loaderData.payslipSummary?.payslipSummary;

  if (isNullish(contribution) || isNullish(payslipSummary)) {
    return <Navigate to={payslipPath} replace />;
  }

  return (
    <PayslipContributionEdit
      editAction={buildUsePayslipIndividualContributionEditAction({ id: contribution.id })}
      field={{
        name: "amount",
        label: i18n.insurances.label.amount,
        value: contribution.amount,
      }}
      version={contribution.version}
      currency={payslipSummary.payslip.currency}
      payslipPath={payslipPath}
    />
  );
};

export default PayslipIndividualContributionEditPage;
