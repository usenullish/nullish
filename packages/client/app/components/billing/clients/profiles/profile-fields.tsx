import { useId } from "react";
import { isNullish, nonNullish } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { AccountType, SystemAccountPurpose } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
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
import { useBillingSettings } from "~/context/contexts/billing-settings.context";
import { useAccountsUi } from "~/kit/data/accounts.hooks";
import { useFormatVatRate } from "~/kit/format/vat-rates.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ProfileFields = ({
  profile,
  vatRates,
  bankRelations,
  systemAccounts,
}: {
  profile?: NonNullable<Api["Profiles"]["Client"]["GetProfileResponse"]["profile"]>;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
  systemAccounts: Api["SystemAccounts"]["Client"]["SystemAccount"][];
}) => {
  const { i18n } = useI18n();
  const billingSettings = useBillingSettings();
  const { accounts } = useAccountsUi();
  const formatVatRate = useFormatVatRate();
  const nameId = useId();
  const paymentTermDaysId = useId();
  const vatRateId = useId();
  const bankRelationId = useId();
  const incomeAccountId = useId();

  const settings = profile?.settings;

  const incomeAccount = profile?.accounts.find(
    ({ purpose }) => purpose === SystemAccountPurpose.DEFAULT_INCOME,
  );

  const notIncomeAccountIds = accounts
    .filter(({ account: { type } }) => type !== AccountType.INCOME)
    .map(({ account: { id } }) => id);

  const defaultLabel = (value: string): string =>
    replacePlaceholders(i18n.billing_profiles.label.default, { "{value}": value });

  const defaultVatRate = vatRates.find(({ id }) => id === billingSettings?.vatRateId);

  const defaultBankRelation = bankRelations.find(
    ({ id }) => id === billingSettings?.bankRelationId,
  );

  const defaultIncome = systemAccounts.find(
    ({ purpose }) => purpose === SystemAccountPurpose.DEFAULT_INCOME,
  );

  const defaultIncomeAccount = accounts.find(
    ({ account: { id } }) => id === defaultIncome?.accountId,
  );

  const bankRelationItems = [
    {
      value: null,
      label: defaultLabel(defaultBankRelation?.name ?? i18n.billing.label.no_bank_relation),
    },
    ...bankRelations.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <>
      {nonNullish(settings) && (
        <>
          <input type="hidden" name="settings.id" value={settings.id} />
          <input type="hidden" name="settings.version" value={settings.version} />
        </>
      )}

      {nonNullish(incomeAccount) && (
        <>
          <input type="hidden" name="incomeAccount.id" value={incomeAccount.id} />
          <input type="hidden" name="incomeAccount.version" value={incomeAccount.version} />
        </>
      )}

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

      <Field>
        <FieldLabel htmlFor={paymentTermDaysId}>{i18n.billing.label.payment_term_days}</FieldLabel>
        <Input
          id={paymentTermDaysId}
          name="paymentTermDays"
          type="number"
          min="0"
          step="1"
          placeholder={
            isNullish(billingSettings)
              ? undefined
              : defaultLabel(`${billingSettings.paymentTermDays}`)
          }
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
          emptyLabel={defaultLabel(
            isNullish(defaultVatRate) ? i18n.vat.label.no_vat_rate : formatVatRate(defaultVatRate),
          )}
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

      <Field>
        <FieldLabel htmlFor={incomeAccountId}>
          {i18n.billing_profiles.label.income_account}
        </FieldLabel>
        <AccountCombobox
          id={incomeAccountId}
          name="incomeAccount.accountId"
          defaultAccountId={incomeAccount?.accountId}
          excludedAccountIds={notIncomeAccountIds}
          placeholder={
            isNullish(defaultIncomeAccount) ? undefined : defaultLabel(defaultIncomeAccount.label)
          }
          required={false}
          postableOnly
        />
      </Field>
    </>
  );
};
