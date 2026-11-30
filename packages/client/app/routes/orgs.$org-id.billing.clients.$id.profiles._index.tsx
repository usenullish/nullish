import type { Route } from "./+types/orgs.$org-id.billing.clients.$id.profiles._index";
import { Link } from "react-router";
import { Plus } from "lucide-react";
import { useOrganization } from "~/context/contexts/organization.context";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { ProfilesServer } from "~/context/server/clients+profiles.server";
import { VatRatesServer } from "~/context/server/vat+rates.server";
import { useClient } from "~/context/contexts/client.context";
import { Pagination } from "~/components/core/pagination";
import { ClientTabs } from "~/components/billing/clients/tabs/client-tabs";
import { ProfilesTable } from "~/components/billing/clients/profiles/profiles-table";
import { Button } from "~/ui/components/button";
import { BillingPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";
import { useI18n } from "~/kit/i18n/i18n.context";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => BillingPath.create({ organizationId }).to({ path: "/clients" }),
    label: ({ i18n }) => i18n.clients.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [profiles, vatRates, bankRelations] = await Promise.all([
    ProfilesServer.create().listProfilesByClientId(args),
    VatRatesServer.create().listAllVatRates(args),
    BankRelationsServer.create().listAllBankRelations(args),
  ]);

  return { profiles, vatRates, bankRelations };
};

// /orgs/:org-id/billing/clients/:id/profiles
const ClientProfilesPage = ({ loaderData }: Route.ComponentProps) => {
  const { i18n } = useI18n();
  const client = useClient();
  const organization = useOrganization();

  const profiles = loaderData.profiles?.data ?? [];

  return (
    <>
      <ClientTabs />

      <div className="flex flex-col gap-4">
        <WriteGuard>
          <div className="flex justify-end">
            <Button
              nativeButton={false}
              render={
                <Link
                  to={BillingPath.create({ organizationId: organization.id }).to({
                    path: `/clients/${client.id}/profiles/new`,
                  })}
                />
              }
              {...testId(testIds.profiles.add)}
            >
              <Plus />
              {i18n.billing_profiles.action.add}
            </Button>
          </div>
        </WriteGuard>

        <ProfilesTable
          profiles={profiles}
          clientId={client.id}
          vatRates={loaderData.vatRates?.data ?? []}
          bankRelations={loaderData.bankRelations?.data ?? []}
        />

        <Pagination count={profiles.length} />
      </div>
    </>
  );
};

export default ClientProfilesPage;
