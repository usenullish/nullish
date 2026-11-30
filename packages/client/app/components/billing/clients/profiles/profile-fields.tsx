import { useId } from "react";
import { Link } from "react-router";
import { nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { AccountType, SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { AccountCombobox } from "~/components/settings/accounts/combobox/account-combobox";
import { VatRateSelect } from "~/components/settings/vat/rates/select/vat-rate-select";
import { useAccounts } from "~/context/contexts/accounts.context";
import { useOrganization } from "~/context/contexts/organization.context";
import { AccountingPath, BillingPath } from "~/navigation";
import { useI18n } from "~/kit/i18n/i18n.context";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ProfileFields = ({
  profile,
  vatRates,
  bankRelations,
}: {
  profile?: NonNullable<Api["Profiles"]["Client"]["GetProfileResponse"]["profile"]>;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
}) => {
  const { i18n } = useI18n();
  const { id: organizationId } = useOrganization();
  const accounts = useAccounts();
  const nameId = useId();
  const paymentTermDaysId = useId();
  const vatRateId = useId();
  const bankRelationId = useId();
  const incomeAccountId = useId();

  const [beforeSettings, afterSettings] =
    i18n.billing_profiles.text.settings_description.split("{link}");
  const [beforeAccounts, afterAccounts] =
    i18n.billing_profiles.text.accounts_description.split("{link}");

  const settings = profile?.settings;

  const incomeAccount = profile?.accounts.find(
    ({ purpose }) => purpose === SystemAccountPurpose.DEFAULT_INCOME,
  );

  const notIncomeAccountIds = (accounts ?? [])
    .filter(({ type }) => type !== AccountType.INCOME)
    .map(({ id }) => id);

  const bankRelationItems = [
    { value: null, label: i18n.billing_profiles.label.empty },
    ...bankRelations.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <>
      <Field>
        <FieldLabel htmlFor={nameId}>
          {i18n.core.label.name} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={nameId}
          name="name"
          defaultValue={profile?.profile.name}
          required
          {...testId(testIds.profiles.name)}
        />
      </Field>

      <FieldSet className="mt-4">
        <FieldLegend>{i18n.billing_profiles.text.settings_title}</FieldLegend>
        <FieldDescription>
          {beforeSettings}
          <Link to={BillingPath.create({ organizationId }).toSettings({ path: "/general" })}>
            {i18n.billing_profiles.label.billing_settings}
          </Link>
          {afterSettings}
        </FieldDescription>

        {nonNullish(settings) && (
          <>
            <input type="hidden" name="settings.id" value={settings.id} />
            <input type="hidden" name="settings.version" value={settings.version} />
          </>
        )}

        <Field>
          <FieldLabel htmlFor={paymentTermDaysId}>
            {i18n.billing.label.payment_term_days}
          </FieldLabel>
          <Input
            id={paymentTermDaysId}
            name="paymentTermDays"
            type="number"
            min="0"
            step="1"
            defaultValue={settings?.paymentTermDays ?? undefined}
            {...testId(testIds.profiles.paymentTermDays)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={vatRateId}>{i18n.invoices.label.vat_rate}</FieldLabel>
          <VatRateSelect
            id={vatRateId}
            name="vatRateId"
            vatRates={vatRates}
            defaultValue={settings?.vatRateId ?? null}
            emptyLabel={i18n.billing_profiles.label.empty}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={bankRelationId}>{i18n.invoices.label.bank_relation}</FieldLabel>
          <Select
            items={bankRelationItems}
            name="bankRelationId"
            defaultValue={settings?.bankRelationId ?? null}
          >
            <SelectTrigger id={bankRelationId} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {bankRelationItems.map(({ value, label }) => (
                <SelectItem key={value ?? ""} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </FieldSet>

      <FieldSet className="mt-4">
        <FieldLegend>{i18n.navigation.accounting}</FieldLegend>
        <FieldDescription>
          {beforeAccounts}
          <Link
            to={AccountingPath.create({ organizationId }).toSettings({ path: "/system-accounts" })}
          >
            {i18n.billing_profiles.label.system_accounts}
          </Link>
          {afterAccounts}
        </FieldDescription>

        {nonNullish(incomeAccount) && (
          <>
            <input type="hidden" name="incomeAccount.id" value={incomeAccount.id} />
            <input type="hidden" name="incomeAccount.version" value={incomeAccount.version} />
          </>
        )}

        <Field>
          <FieldLabel htmlFor={incomeAccountId}>
            {i18n.billing_profiles.label.income_account}
          </FieldLabel>
          <AccountCombobox
            id={incomeAccountId}
            name="incomeAccount.accountId"
            defaultAccountId={incomeAccount?.accountId}
            excludedAccountIds={notIncomeAccountIds}
            required={false}
            postableOnly
          />
        </Field>
      </FieldSet>
    </>
  );
};
