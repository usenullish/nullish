import { useOrganization } from "~/context/contexts/organization.context";
import { NewContributionRate } from "~/components/settings/payroll/contributions/new/new-contribution-rate";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/contributions" }),
    label: ({ i18n }) => i18n.contributions.action.create,
  },
};

const NewContributionRatePage = () => {
  const { id: organizationId } = useOrganization();

  return <NewContributionRate organizationId={organizationId} />;
};

// /orgs/:orgId/payroll/settings/contributions/new
export default NewContributionRatePage;
