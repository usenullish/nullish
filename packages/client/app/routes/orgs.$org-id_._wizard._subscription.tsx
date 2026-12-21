import type { Route } from "./+types/orgs.$org-id_._wizard._subscription";
import { Outlet } from "react-router";
import { SubscriptionGuard } from "~/components/auth/guards/subscription-guard";
import { SubscriptionContext } from "~/context/contexts/subscription.context";
import { SubscriptionSummariesServer } from "~/context/server/subscription-summaries.server";

export const loader = async (args: Route.LoaderArgs) => {
  return await SubscriptionSummariesServer.create().listAll(args);
};

const WizardSubscriptionLayout = ({ loaderData }: Route.ComponentProps) => {
  const [subscription] = loaderData?.data ?? [];

  return (
    <SubscriptionContext.Provider value={subscription}>
      <SubscriptionGuard>
        <Outlet />
      </SubscriptionGuard>
    </SubscriptionContext.Provider>
  );
};

export default WizardSubscriptionLayout;
