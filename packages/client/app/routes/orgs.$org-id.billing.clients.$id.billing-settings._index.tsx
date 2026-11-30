import type { Route } from "./+types/orgs.$org-id.billing.clients.$id.billing-settings._index";
import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { SystemAccountsServer } from "~/context/server/accounts-system.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { ClientBillingSettingsServer } from "~/context/server/clients+billing+settings.server";
import { loadVatAndPeriod } from "~/context/loaders/vat-period.loader.server";
import { useClient } from "~/context/contexts/client.context";
import { ClientBillingSettingsEdit } from "~/components/billing/clients/billing-settings/client-billing-settings-edit";
import { ClientTabs } from "~/components/billing/clients/tabs/client-tabs";
import { BillingPath } from "~/navigation";
import type { BreadcrumbHandle } from "~/kit/router/route-handle";

export const handle: BreadcrumbHandle = {
  breadcrumb: {
    back: ({ organizationId }) => BillingPath.create({ organizationId }).to({ path: "/clients" }),
    label: ({ i18n }) => i18n.clients.text.details,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [settings, vatAndPeriod, bankRelations, systemAccounts] = await Promise.all([
    ClientBillingSettingsServer.create().listClientBillingSettings(args),
    loadVatAndPeriod(args),
    BankRelationsServer.create().listAllBankRelations(args),
    SystemAccountsServer.create().listSystemAccountsByPurpose({
      args,
      purpose: SystemAccountPurpose.DEFAULT_INCOME,
    }),
  ]);

  return {
    ...vatAndPeriod,
    settings: settings?.data[0],
    bankRelations,
    defaultIncome: systemAccounts?.data[0],
  };
};

// /orgs/:org-id/billing/clients/:id/billing-settings
const ClientBillingSettingsPage = ({ loaderData }: Route.ComponentProps) => {
  const client = useClient();

  return (
    <>
      <ClientTabs />

      <ClientBillingSettingsEdit
        clientId={client.id}
        settings={loaderData.settings}
        vatRates={loaderData.rates?.data ?? []}
        vatMethods={loaderData.methods?.data ?? []}
        periods={loaderData.periods?.data ?? []}
        bankRelations={loaderData.bankRelations?.data ?? []}
        defaultIncome={loaderData.defaultIncome}
      />
    </>
  );
};

export default ClientBillingSettingsPage;
