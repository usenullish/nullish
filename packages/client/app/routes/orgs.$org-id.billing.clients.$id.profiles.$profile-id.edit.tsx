import type { Route } from "./+types/orgs.$org-id.billing.clients.$id.profiles.$profile-id.edit";
import { isNullish } from "@usenullish/nullish-common";
import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { Navigate } from "react-router";
import { ProfileEdit } from "~/components/billing/clients/profiles/profile-edit";
import { SystemAccountsServer } from "~/context/server/accounts-system.server";
import { BankRelationsServer } from "~/context/server/bank-relations.server";
import { ProfilesServer } from "~/context/server/clients+profiles.server";
import { VatRatesServer } from "~/context/server/vat+rates.server";
import { useClient } from "~/context/contexts/client.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { BillingPath } from "~/navigation";
import type { RouteHandle } from "~/kit/router/route-handle";

export const handle: RouteHandle = {
  permission: { write: true },
  breadcrumb: {
    back: ({ organizationId, params }) =>
      BillingPath.create({ organizationId }).to({ path: `/clients/${params.id ?? ""}/profiles` }),
    label: ({ i18n }) => i18n.billing_profiles.text.edit_title,
  },
};

export const loader = async (args: Route.LoaderArgs) => {
  const [profile, vatRates, bankRelations, systemAccounts] = await Promise.all([
    ProfilesServer.create().getProfile(args),
    VatRatesServer.create().listAllVatRates(args),
    BankRelationsServer.create().listAllBankRelations(args),
    SystemAccountsServer.create().listSystemAccountsByPurpose({
      args,
      purpose: SystemAccountPurpose.DEFAULT_INCOME,
    }),
  ]);

  return { profile, vatRates, bankRelations, defaultIncome: systemAccounts?.data[0] };
};

const ProfileEditPage = ({ loaderData }: Route.ComponentProps) => {
  const organization = useOrganization();
  const client = useClient();

  const profilesPath = BillingPath.create({ organizationId: organization.id }).to({
    path: `/clients/${client.id}/profiles`,
  });

  const profile = loaderData.profile?.profile;

  if (isNullish(profile)) {
    return <Navigate to={profilesPath} replace />;
  }

  return (
    <ProfileEdit
      profile={profile}
      profilesPath={profilesPath}
      vatRates={loaderData.vatRates?.data ?? []}
      bankRelations={loaderData.bankRelations?.data ?? []}
      defaultIncome={loaderData.defaultIncome}
    />
  );
};

// /orgs/:orgId/billing/clients/:id/profiles/:profileId/edit
export default ProfileEditPage;
