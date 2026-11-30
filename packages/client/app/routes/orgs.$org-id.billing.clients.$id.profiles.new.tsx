import type { Route } from "./+types/orgs.$org-id.billing.clients.$id.profiles.new";
import { NewProfile } from "~/components/billing/clients/new/new-profile";
import { useClient } from "~/context/contexts/client.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { SystemAccountsServer } from "~/context/server/accounts-system.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { VatRatesServer } from "~/context/server/vat+rates.server";
import type { RouteHandle } from "~/kit/router/route-handle";
import { BillingPath } from "~/navigation";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      BillingPath.create({ organizationId }).to({ path: `/clients/${params.id ?? ""}/profiles` }),
    label: ({ i18n }) => i18n.billing_profiles.action.create,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [vatRates, bankRelations, systemAccounts] = await Promise.all([
    VatRatesServer.create().listAllVatRates(args),
    BankRelationsServer.create().listAllBankRelations(args),
    SystemAccountsServer.create().listAllSystemAccounts(args),
  ]);

  return { vatRates, bankRelations, systemAccounts };
};

const NewProfilePage = ({ loaderData }: Route.ComponentProps) => {
  const { id: organizationId } = useOrganization();
  const { id: clientId } = useClient();

  return (
    <NewProfile
      organizationId={organizationId}
      clientId={clientId}
      vatRates={loaderData.vatRates?.data ?? []}
      bankRelations={loaderData.bankRelations?.data ?? []}
      systemAccounts={loaderData.systemAccounts?.data ?? []}
    />
  );
};

// /orgs/:orgId/billing/clients/:id/profiles/new
export default NewProfilePage;
