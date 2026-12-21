import type { Route } from "./+types/orgs.$org-id.payroll.settings_.contributions.new";
import { ContributionRateType } from "@usenullish/nullish-schema/composites";
import { ContributionRateSummariesServer } from "~/context/server/contribution-rate-summaries.server";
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

export const loader = async (args: Route.LoaderArgs) => {
  const summaries =
    await ContributionRateSummariesServer.create().listUnemploymentInsuranceRateSummaries(args);

  const [summary] = summaries?.data ?? [];

  return {
    unemploymentInsuranceRate:
      summary?.type === ContributionRateType.STATUTORY ? summary.rate : undefined,
  };
};

const NewContributionRatePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();

  return (
    <NewContributionRate
      organizationId={organizationId}
      unemploymentInsuranceRate={loaderData.unemploymentInsuranceRate}
    />
  );
};

// /orgs/:orgId/payroll/settings/contributions/new
export default NewContributionRatePage;
