import type { Route } from "./+types/orgs.$org-id";
import { useOptionalOrganizations } from "~/context/contexts/organizations.context";
import { isNullish } from "@usenullish/nullish-common";
import { Navigate, Outlet, type ShouldRevalidateFunction } from "react-router";
import { NonNullishOrganizationContext } from "~/context/contexts/organization.context";
import { OrganizationLayout } from "~/components/layout/organization-layout";
import { OrganizationEventsListener } from "~/components/core/organization-events-listener";
import { SubscriptionGuard } from "~/components/auth/guards/subscription-guard";
import { WriteRouteGuard } from "~/components/auth/guards/write-route-guard";
import { AccountsContext } from "~/context/contexts/accounts.context";
import { AccountingSettingsContext } from "~/context/contexts/accounting-settings.context";
import { BillingSettingsContext } from "~/context/contexts/billing-settings.context";
import { ClientsContext } from "~/context/contexts/clients.context";
import { OrganizationStreamProvider } from "~/context/providers/organization-stream-provider";
import { OnboardingContext } from "~/context/contexts/onboarding.context";
import { SubscriptionContext } from "~/context/contexts/subscription.context";
import { loadOrganizationData } from "~/context/loaders/organization.loader.server";
import { UnscopedPath } from "~/navigation";

export const loader = async (args: Route.LoaderArgs) => {
  return await loadOrganizationData(args);
};

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentParams,
  nextParams,
  currentUrl,
  nextUrl,
}) => currentParams["org-id"] !== nextParams["org-id"] || currentUrl.href === nextUrl.href;

const Layout = ({ loaderData }: Route.ComponentProps) => {
  const organizations = useOptionalOrganizations();
  const organization = organizations?.find((org) => org.id === loaderData.orgId);

  if (isNullish(organization)) {
    return <Navigate to={UnscopedPath.create().toOrganizations()} replace />;
  }

  return (
    <NonNullishOrganizationContext.Provider value={organization}>
      <SubscriptionContext.Provider value={loaderData.subscription}>
        <SubscriptionGuard>
          <OrganizationStreamProvider organizationId={organization.id}>
            <OrganizationEventsListener>
              <AccountsContext.Provider value={loaderData.accounts}>
                <AccountingSettingsContext.Provider value={loaderData.accountingSettings}>
                  <BillingSettingsContext.Provider value={loaderData.billingSettings}>
                    <ClientsContext.Provider value={loaderData.clients}>
                      <OnboardingContext.Provider value={loaderData.onboarding}>
                        <OrganizationLayout>
                          <WriteRouteGuard>
                            <Outlet />
                          </WriteRouteGuard>
                        </OrganizationLayout>
                      </OnboardingContext.Provider>
                    </ClientsContext.Provider>
                  </BillingSettingsContext.Provider>
                </AccountingSettingsContext.Provider>
              </AccountsContext.Provider>
            </OrganizationEventsListener>
          </OrganizationStreamProvider>
        </SubscriptionGuard>
      </SubscriptionContext.Provider>
    </NonNullishOrganizationContext.Provider>
  );
};

export default Layout;
