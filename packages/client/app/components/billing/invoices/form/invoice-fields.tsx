import { useId, useState } from "react";
import {
  isNullish,
  nonNullish,
  type Nullable,
  type Nullish,
  type Option,
  toLocalDateString,
} from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useFormatNumber } from "~/kit/format/number.hooks";
import { useAccountsUi } from "~/kit/data/accounts.hooks";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { VatRateSelect } from "~/components/settings/vat/rates/select/vat-rate-select";
import { ClientCombobox } from "~/components/billing/clients/combobox/client-combobox";
import { IncomeAccountCombobox } from "~/components/billing/income-account/income-account-combobox";
import { CurrencyFields } from "~/components/core/currency-fields";
import { useOptionalBillingSettings } from "~/context/contexts/billing-settings.context";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import { isInvoiceVatRateUsableOn } from "~/kit/utils/vat-rates.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type VatRate = Api["VatRates"]["Client"]["VatRate"];
type ClientSummary = Api["ClientSummaries"]["Client"]["ClientSummary"];
type ClientBillingSettings = NonNullable<ClientSummary["billingSettings"]>;

const dueDate = ({ issueOn, days }: { issueOn: string; days: Option<number> }): string => {
  const date = new Date(issueOn);

  if (isNullish(days) || Number.isNaN(date.getTime())) {
    return "";
  }

  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
};

export const InvoiceFields = ({
  invoice,
  vatRates,
  vatMethods,
  periods,
  clientSummaries = [],
  showMain = true,
  showMore = true,
}: {
  invoice?: Api["InvoiceSummaries"]["Client"]["InvoiceSummary"]["invoice"];
  vatRates: VatRate[];
  vatMethods: Api["VatMethods"]["Client"]["VatMethod"][];
  periods: Api["Periods"]["Client"]["Period"][];
  clientSummaries?: ClientSummary[];
  showMain?: boolean;
  showMore?: boolean;
}) => {
  const { i18n } = useI18n();
  const clientId = useId();
  const issueOnId = useId();
  const dueOnId = useId();
  const vatRateId = useId();
  const incomeAccountId = useId();

  const billingSettings = useOptionalBillingSettings();

  const [issueOn, setIssueOn] = useState(() => toLocalDateString(invoice?.issueOn ?? new Date()));
  const [dueOn, setDueOn] = useState(() =>
    isNullish(invoice)
      ? dueDate({ issueOn, days: billingSettings?.paymentTermDays })
      : isNullish(invoice.dueOn)
        ? ""
        : toLocalDateString(invoice.dueOn),
  );
  const [dueOnEdited, setDueOnEdited] = useState(nonNullish(invoice));

  const usableVatRate = (vatRateId: Nullish<VatRate["id"]>): Nullable<VatRate["id"]> => {
    const rate = vatRates.find(({ id }) => id === vatRateId);

    return nonNullish(rate) &&
      isInvoiceVatRateUsableOn({ rate, date: issueOn, vatMethods, periods })
      ? rate.id
      : null;
  };

  const [vatRate, setVatRate] = useState<Nullable<VatRate["id"]>>(() =>
    nonNullish(invoice) ? invoice.vatRateId : usableVatRate(billingSettings?.vatRateId),
  );
  const [vatRateEdited, setVatRateEdited] = useState(false);
  const [incomeAccount, setIncomeAccount] = useState<
    Nullish<ClientBillingSettings["incomeAccountId"]>
  >(invoice?.incomeAccountId);
  const [incomeAccountEdited, setIncomeAccountEdited] = useState(false);

  const accountingSettings = useOptionalAccountingSettings();
  const formatNumber = useFormatNumber();
  const { accounts } = useAccountsUi();

  const [currency, setCurrency] = useState(invoice?.currency ?? accountingSettings?.baseCurrency);

  const [clientSettings, setClientSettings] = useState<Nullish<ClientBillingSettings>>();

  const paymentTermDays = clientSettings?.paymentTermDays ?? billingSettings?.paymentTermDays;

  const applyClientSettings = (selectedClientId: Option<ClientSummary["client"]["id"]>) => {
    const settings = clientSummaries.find(
      ({ client: { id } }) => id === selectedClientId,
    )?.billingSettings;

    setClientSettings(settings);

    if (!dueOnEdited) {
      setDueOn(
        dueDate({ issueOn, days: settings?.paymentTermDays ?? billingSettings?.paymentTermDays }),
      );
    }

    if (!vatRateEdited) {
      setVatRate(usableVatRate(settings?.vatRateId ?? billingSettings?.vatRateId));
    }

    if (!incomeAccountEdited) {
      setIncomeAccount(settings?.incomeAccountId);
    }
  };

  const validRates = vatRates.filter((rate) =>
    isInvoiceVatRateUsableOn({ rate, date: issueOn, vatMethods, periods }),
  );

  const selectedVatRate = vatRates.find(({ id }) => id === vatRate);

  const summaryVat = isNullish(selectedVatRate)
    ? undefined
    : `${i18n.invoices.label.vat} ${formatNumber({ value: selectedVatRate.rate, maximumFractionDigits: 3 })} %`;

  const summaryAccount = accounts.find(({ account: { id } }) => id === incomeAccount)?.label;

  const summaryText = nonNullish(summaryVat)
    ? nonNullish(summaryAccount)
      ? i18n.invoices.text.summary_vat_account
      : i18n.invoices.text.summary_vat
    : nonNullish(summaryAccount)
      ? i18n.invoices.text.summary_account
      : i18n.invoices.text.summary_no_vat;

  const summary = replacePlaceholders(summaryText, {
    "{currency}": currency ?? "",
    "{vat}": summaryVat ?? "",
    "{account}": summaryAccount ?? "",
  });

  return (
    <>
      <div hidden={!showMain} className="flex flex-col gap-5">
        <Field {...testId(testIds.invoices.client)}>
          <FieldLabel htmlFor={clientId}>
            {i18n.invoices.label.client} <span aria-hidden="true">*</span>
          </FieldLabel>
          <ClientCombobox
            id={clientId}
            name="clientId"
            autoFocus
            defaultClientId={invoice?.clientId}
            onClientChange={isNullish(invoice) ? applyClientSettings : undefined}
          />
        </Field>

        <div className="grid grid-cols-2 gap-4">
          <Field>
            <FieldLabel htmlFor={issueOnId}>{i18n.invoices.label.issue_date}</FieldLabel>
            <Input
              id={issueOnId}
              name="issueOn"
              type="date"
              value={issueOn}
              onChange={($event) => {
                setIssueOn($event.target.value);

                if (!dueOnEdited) {
                  setDueOn(
                    dueDate({
                      issueOn: $event.target.value,
                      days: paymentTermDays,
                    }),
                  );
                }

                const rate = vatRates.find(({ id }) => id === vatRate);

                if (
                  nonNullish(rate) &&
                  !isInvoiceVatRateUsableOn({
                    rate,
                    date: $event.target.value,
                    vatMethods,
                    periods,
                  })
                ) {
                  setVatRate(null);
                }
              }}
              required
              {...testId(testIds.invoices.issueOn)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor={dueOnId}>{i18n.invoices.label.due_date}</FieldLabel>
            <Input
              id={dueOnId}
              name="dueOn"
              type="date"
              value={dueOn}
              onChange={($event) => {
                setDueOn($event.target.value);
                setDueOnEdited(true);
              }}
              {...testId(testIds.invoices.dueOn)}
            />
          </Field>
        </div>

        {!showMore && <p className="text-xs">{summary}</p>}
      </div>

      <div hidden={!showMore} className="flex flex-col gap-5">
        <CurrencyFields
          defaultCurrency={invoice?.currency}
          defaultExchangeRate={invoice?.exchangeRate}
          onCurrencyChange={setCurrency}
        />

        <Field>
          <FieldLabel htmlFor={vatRateId}>{i18n.invoices.label.vat_rate}</FieldLabel>
          <VatRateSelect
            id={vatRateId}
            name="vatRateId"
            vatRates={validRates}
            value={vatRate}
            onValueChange={(value) => {
              setVatRate(value);
              setVatRateEdited(true);
            }}
          />
        </Field>

        <Field {...testId(testIds.invoices.incomeAccount)}>
          <FieldLabel htmlFor={incomeAccountId}>{i18n.billing.label.income_account}</FieldLabel>
          <IncomeAccountCombobox
            key={clientSettings?.id}
            id={incomeAccountId}
            incomeAccountId={incomeAccount}
            placeholder={i18n.billing.label.default_income_account}
            onAccountChange={(accountId) => {
              setIncomeAccount(accountId);
              setIncomeAccountEdited(true);
            }}
          />
        </Field>
      </div>
    </>
  );
};
