import type { Route } from "./+types/orgs.$org-id.payroll.settings_.admin-costs.$id";
import { useOrganization } from "~/context/contexts/organization.context";
import { StatutoryAdminCostRatesServer } from "~/context/server/statutory-admin-cost-rates.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { StatutoryAdminCostRateEdit } from "~/components/settings/payroll/admin-costs/edit/statutory-admin-cost-rate-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/contributions" }),
    label: ({ i18n }) => i18n.admin_costs.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return StatutoryAdminCostRatesServer.create().getStatutoryAdminCostRate(args);
};

const StatutoryAdminCostRatePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { rate } = loaderData ?? { rate: undefined };

  if (isNullish(rate)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <StatutoryAdminCostRateEdit organizationId={organizationId} rate={rate} />;
};

// /orgs/:orgId/payroll/settings/admin-costs/:id
export default StatutoryAdminCostRatePage;
