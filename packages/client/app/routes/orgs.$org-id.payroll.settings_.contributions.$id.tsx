import type { Route } from "./+types/orgs.$org-id.payroll.settings_.contributions.$id";
import { useOrganization } from "~/context/contexts/organization.context";
import { OrganizationContributionRatesServer } from "~/context/server/organization-contribution-rates.server";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate } from "react-router";
import { ContributionRateEdit } from "~/components/settings/payroll/contributions/edit/contribution-rate-edit";
import type { RouteHandle } from "~/kit/router/route-handle";
import { PayrollPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId }) =>
      PayrollPath.create({ organizationId }).to({ path: "/settings/contributions" }),
    label: ({ i18n }) => i18n.contributions.text.edit,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  return OrganizationContributionRatesServer.create().getOrganizationContributionRate(args);
};

const ContributionRatePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { rate } = loaderData ?? { rate: undefined };

  if (isNullish(rate)) {
    return <Navigate to={`/orgs/${organizationId}`} replace />;
  }

  return <ContributionRateEdit organizationId={organizationId} rate={rate} />;
};

// /orgs/:orgId/payroll/settings/contributions/:id
export default ContributionRatePage;
