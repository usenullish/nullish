import { useActionState, useId, useState } from "react";
import { useRevalidator } from "react-router";
import { isNullish, nonNullish, type Option, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { type FormState, INIT_FORM_STATE } from "~/context/form/form";
import { buildUseClientBillingSettingsEditAction } from "~/context/form/client-billing-settings-edit.form";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { IncomeAccountCombobox } from "~/components/billing/income-account/income-account-combobox";
import { VatRateSelect } from "~/components/settings/vat/rates/select/vat-rate-select";
import { useOptionalBillingSettings } from "~/context/contexts/billing-settings.context";
import { useAccountsUi } from "~/kit/data/accounts.hooks";
import { useFormatVatRate } from "~/kit/format/vat-rates.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { useNotify } from "~/kit/notifications/notify.hook";
import { useFormAction } from "~/kit/data/form.hooks";
import { buildFormSubmit } from "~/kit/utils/form.utils";
import { selectableInvoiceVatRates } from "~/kit/utils/vat-rates.utils";
import { WriteGuard } from "~/components/auth/guards/write-guard";
import { VersionInput } from "~/components/core/version-input";
import type { ApiWithClientIdArgs } from "~/lib/api/_clients";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

export const ClientBillingSettingsEdit = ({
  clientId,
  settings,
  vatRates,
  vatMethods,
  periods,
  bankRelations,
  defaultIncome,
}: ApiWithClientIdArgs & {
  settings: Option<
    Api["ClientBillingSettings"]["Client"]["GetClientBillingSettingsResponse"]["data"][number]
  >;
  vatRates: Api["VatRates"]["Client"]["VatRate"][];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
  bankRelations: Api["BankRelations"]["Client"]["BankRelation"][];
  defaultIncome: Option<Api["SystemAccounts"]["Client"]["SystemAccount"]>;
}) => {
  const { i18n } = useI18n();
  const { notifySuccess } = useNotify();
  const { revalidate } = useRevalidator();
  const billingSettings = useOptionalBillingSettings();
  const { accounts } = useAccountsUi();
  const formatVatRate = useFormatVatRate();
  const paymentTermDaysId = useId();
  const vatRateId = useId();
  const bankRelationId = useId();
  const incomeAccountId = useId();

  const defaultLabel = (value: string): string =>
    replacePlaceholders(i18n.billing.label.default, { "{value}": value });

  const [today] = useState(() => toLocalDateString(new Date()));

  const selectableVatRates = selectableInvoiceVatRates({
    vatRates,
    selectedId: settings?.vatRateId,
    date: today,
    vatMethods,
    periods,
  });

  const defaultVatRate = vatRates.find(({ id }) => id === billingSettings?.vatRateId);

  const defaultBankRelation = bankRelations.find(
    ({ id }) => id === billingSettings?.bankRelationId,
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

  const saveAction = buildUseClientBillingSettingsEditAction({
    clientId,
    settingId: settings?.id,
  });

  const saveWithNotifyAction = useFormAction({
    action: async (args) => {
      const state = await saveAction(args);

      if (state.name === "ready") {
        await revalidate();
        notifySuccess({ msg: i18n.billing.toast.update_success });
      }

      return state;
    },
    errorMsg: i18n.billing.toast.update_error,
  });

  const [, onAction, pending] = useActionState<FormState, FormData>(
    saveWithNotifyAction,
    INIT_FORM_STATE,
  );

  return (
    <form
      key={settings?.version}
      onSubmit={buildFormSubmit({ onAction })}
      className="mx-auto w-full max-w-2xl py-10"
    >
      {nonNullish(settings) && <VersionInput version={settings.version} />}

      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={paymentTermDaysId}>
            {i18n.billing.label.payment_term_days}
          </FieldLabel>
          <Input
            id={paymentTermDaysId}
            name="paymentTermDays"
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            min="0"
            step="1"
            placeholder={
              isNullish(billingSettings)
                ? undefined
                : defaultLabel(`${billingSettings.paymentTermDays}`)
            }
            defaultValue={settings?.paymentTermDays ?? undefined}
            {...testId(testIds.clientBillingSettings.paymentTermDays)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={vatRateId}>{i18n.invoices.label.vat_rate}</FieldLabel>
          <VatRateSelect
            id={vatRateId}
            name="vatRateId"
            vatRates={selectableVatRates}
            defaultValue={settings?.vatRateId ?? null}
            emptyLabel={defaultLabel(
              isNullish(defaultVatRate)
                ? i18n.vat.label.no_vat_rate
                : formatVatRate(defaultVatRate),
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
            <SelectTrigger
              id={bankRelationId}
              className="w-full"
              {...testId(testIds.clientBillingSettings.bankRelation)}
            >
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

        <Field {...testId(testIds.clientBillingSettings.incomeAccount)}>
          <FieldLabel htmlFor={incomeAccountId}>{i18n.billing.label.income_account}</FieldLabel>
          <IncomeAccountCombobox
            id={incomeAccountId}
            incomeAccountId={settings?.incomeAccountId}
            placeholder={
              isNullish(defaultIncomeAccount) ? undefined : defaultLabel(defaultIncomeAccount.label)
            }
          />
        </Field>

        <WriteGuard>
          <Field>
            <Button
              type="submit"
              disabled={pending}
              {...testId(testIds.clientBillingSettings.save)}
            >
              {pending ? i18n.core.state.saving : i18n.core.action.save}
            </Button>
          </Field>
        </WriteGuard>
      </FieldGroup>
    </form>
  );
};
