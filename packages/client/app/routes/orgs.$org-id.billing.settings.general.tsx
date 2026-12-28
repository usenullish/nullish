import type { Route } from "./+types/orgs.$org-id.billing.settings.general";
import { isNullish } from "@usenullish/nullish-common";
import { useOptionalBillingSettings } from "~/context/contexts/billing-settings.context";
import { loadVatAndPeriod } from "~/context/loaders/vat-period.loader.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { BillingSettingsEdit } from "~/components/settings/billing/edit/billing-settings-edit";

export const loader = async (args: Route.LoaderArgs) => {
  const [vatAndPeriod, bankRelations] = await Promise.all([
    loadVatAndPeriod(args),
    BankRelationsServer.create().listAllBankRelations(args),
  ]);

  return { ...vatAndPeriod, bankRelations };
};

const BillingSettingsPage = ({ loaderData }: Route.ComponentProps) => {
  const billingSettings = useOptionalBillingSettings();

  if (isNullish(billingSettings)) {
    return null;
  }

  return (
    <BillingSettingsEdit
      billingSettings={billingSettings}
      vatRates={loaderData.rates?.data ?? []}
      vatMethods={loaderData.methods?.data ?? []}
      periods={loaderData.periods?.data ?? []}
      bankRelations={loaderData.bankRelations?.data ?? []}
    />
  );
};

export default BillingSettingsPage;
