import { isNullish, type Nullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/ui/components/table";
import { ProfileActions } from "~/components/billing/clients/profiles/profile-actions";
import { useAccountsUi } from "~/kit/data/accounts.hooks";
import { useFormatVatRate } from "~/kit/format/vat-rates.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ProfilesTable = ({
  profiles,
  clientId,
  vatRates,
  bankRelations,
}: {
  profiles: Api["Profiles"]["Client"]["GetProfilesResponse"]["data"];
  clientId: NonNullable<Api["Clients"]["Client"]["GetClientResponse"]["client"]>["id"];
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
}) => {
  const { i18n } = useI18n();
  const { accounts } = useAccountsUi();
  const formatVatRate = useFormatVatRate();

  const accountLabels = new Map(accounts.map(({ account, label }) => [account.id, label]));
  const vatRateLabels = new Map(vatRates.map((rate) => [rate.id, formatVatRate(rate)]));
  const bankRelationNames = new Map(bankRelations.map(({ id, name }) => [id, name]));

  const labelOf = ({ id, labels }: { id: Nullish<string>; labels: Map<string, string> }): string =>
    isNullish(id) ? "—" : (labels.get(id) ?? "—");

  const incomeAccountIdOf = ({ accounts }: (typeof profiles)[number]): Option<string> =>
    accounts.find(({ purpose }) => purpose === SystemAccountPurpose.DEFAULT_INCOME)?.accountId;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{i18n.core.label.name}</TableHead>
          <TableHead>{i18n.billing.label.payment_term_days}</TableHead>
          <TableHead>{i18n.invoices.label.vat_rate}</TableHead>
          <TableHead>{i18n.invoices.label.bank_relation}</TableHead>
          <TableHead>{i18n.billing_profiles.label.income_account}</TableHead>
          <TableHead className="w-px" />
        </TableRow>
      </TableHeader>

      <TableBody>
        {profiles.length === 0 ? (
          <TableRow>
            <TableCell colSpan={6} className="text-muted-foreground">
              {i18n.billing_profiles.text.empty}
            </TableCell>
          </TableRow>
        ) : (
          profiles.map((profile) => (
            <TableRow key={profile.profile.id} {...testId(testIds.profiles.profile)}>
              <TableCell className="whitespace-normal">{profile.profile.name}</TableCell>
              <TableCell>{profile.settings?.paymentTermDays ?? "—"}</TableCell>
              <TableCell className="whitespace-normal">
                {labelOf({ id: profile.settings?.vatRateId, labels: vatRateLabels })}
              </TableCell>
              <TableCell className="whitespace-normal">
                {labelOf({ id: profile.settings?.bankRelationId, labels: bankRelationNames })}
              </TableCell>
              <TableCell className="whitespace-normal">
                {labelOf({ id: incomeAccountIdOf(profile), labels: accountLabels })}
              </TableCell>
              <TableCell className="w-px">
                <ProfileActions profile={profile} clientId={clientId} />
              </TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
};
