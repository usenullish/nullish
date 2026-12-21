import type { Route } from "./+types/orgs.$org-id_._wizard";
import { Navigate, Outlet } from "react-router";
import { isNullish } from "@usenullish/nullish-common";
import { SubscriptionGuard } from "~/components/auth/guards/subscription-guard";
import { useOrganizations } from "~/context/contexts/organizations.context";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { SubscriptionContext } from "~/context/contexts/subscription.context";
import { SubscriptionSummariesServer } from "~/context/server/subscription-summaries.server";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await SubscriptionSummariesServer.create().listAll(args);
};

const WizardRouteLayout = ({ loaderData, params }: Route.ComponentProps) => {
  const organizations = useOrganizations();
  const organization = organizations?.find(({ id }) => id === params["org-id"]);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  const [subscription] = loaderData?.data ?? [];

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <SubscriptionContext.Provider value={subscription}>
        <SubscriptionGuard>
          <Outlet />
        </SubscriptionGuard>
      </SubscriptionContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default WizardRouteLayout;
