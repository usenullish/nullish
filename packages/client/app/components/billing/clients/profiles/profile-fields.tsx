import { useId } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { AccountType } from "@usenullish/nullish-schema/db";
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
import { useAccounts } from "~/context/contexts/accounts.context";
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
  const accounts = useAccounts();
  const nameId = useId();
  const accountId = useId();
  const paymentTermDaysId = useId();
  const vatRateId = useId();
  const bankRelationId = useId();

  const notIncomeAccountIds = (accounts ?? [])
    .filter(({ type }) => type !== AccountType.INCOME)
    .map(({ id }) => id);

  const bankRelationItems = [
    { value: null, label: i18n.billing_profiles.label.default },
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
          defaultValue={profile?.name}
          required
          {...testId(testIds.profiles.name)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={accountId}>{i18n.billing_profiles.label.income_account}</FieldLabel>
        <AccountCombobox
          id={accountId}
          name="accountId"
          defaultAccountId={profile?.accountId ?? undefined}
          excludedAccountIds={notIncomeAccountIds}
          required={false}
          postableOnly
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
          placeholder={i18n.billing_profiles.label.default}
          defaultValue={profile?.paymentTermDays ?? undefined}
          {...testId(testIds.profiles.paymentTermDays)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={vatRateId}>{i18n.invoices.label.vat_rate}</FieldLabel>
        <VatRateSelect
          id={vatRateId}
          name="vatRateId"
          vatRates={vatRates}
          defaultValue={profile?.vatRateId ?? null}
          emptyLabel={i18n.billing_profiles.label.default}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={bankRelationId}>{i18n.invoices.label.bank_relation}</FieldLabel>
        <Select
          items={bankRelationItems}
          name="bankRelationId"
          defaultValue={profile?.bankRelationId ?? null}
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
    </>
  );
};
