import { useOrganization } from "~/context/contexts/organization.context";
import { NewStatutoryAdminCostRate } from "~/components/settings/payroll/admin-costs/new/new-statutory-admin-cost-rate";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/contributions" }),
    label: ({ i18n }) => i18n.admin_costs.action.create,
  },
};

const NewStatutoryAdminCostRatePage = () => {
  const { id: organizationId } = useOrganization();

  return <NewStatutoryAdminCostRate organizationId={organizationId} />;
};

// /orgs/:orgId/payroll/settings/admin-costs/new
export default NewStatutoryAdminCostRatePage;
