import { useOrganization } from "~/context/contexts/organization.context";
import { GeneratePayslips } from "~/components/payroll/payslips/generate/generate-payslips";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) => PayrollPath.create({ organizationId }).to({ path: "/payslips" }),
    label: ({ i18n }) => i18n.payslips.action.create,
  },
};

// /orgs/:orgId/payroll/payslips/new
const GeneratePayslipsPage = () => {
  const { id: organizationId } = useOrganization();

  return <GeneratePayslips organizationId={organizationId} />;
};

export default GeneratePayslipsPage;
