import { useId, useState } from "react";
import { convertUlpsToString, isNullish, toLocalDateString } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import {
  ContributionPayer,
  ContributionPeriodicity,
  IndividualContribution,
} from "@usenullish/nullish-schema/db";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useCurrencyDecimals } from "~/kit/data/currencies.hooks";
import { amountStep } from "~/kit/utils/amount.utils";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { useI18n } from "~/kit/i18n/i18n.context";
import { CurrencyCombobox } from "~/components/core/currency-combobox";
import { InputDate } from "~/components/core/input-date";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type IndividualContributionAmount =
  Api["IndividualContributionAmounts"]["Client"]["IndividualContributionAmount"];

export const IndividualContributionAmountFields = ({
  amount,
  payerDisabled = false,
}: {
  amount?: IndividualContributionAmount;
  payerDisabled?: boolean;
}) => {
  const { i18n } = useI18n();
  const accountingSettings = useOptionalAccountingSettings();
  const currencyDecimals = useCurrencyDecimals();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  const [currency, setCurrency] = useState(amount?.currency ?? accountingSettings?.baseCurrency);
  const decimals = currencyDecimals(currency);

  const payers = Object.values(ContributionPayer).map((value) => ({
    value,
    label: i18n.contributions.payer[value],
  }));

  const periodicities = Object.values(ContributionPeriodicity).map((value) => ({
    value,
    label: i18n.insurances.periodicity[value],
  }));

  return (
    <FieldGroup>
      <input
        type="hidden"
        name="contribution"
        value={amount?.contribution ?? IndividualContribution.OCCUPATIONAL_PENSION}
      />
      {!isNullish(decimals) && <input type="hidden" name="decimals" value={decimals} />}

      <Field>
        <FieldLabel htmlFor={fieldId("payer")}>
          {i18n.contributions.label.payer} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Select
          items={payers}
          name="payer"
          defaultValue={amount?.payer ?? ContributionPayer.EMPLOYEE_AND_EMPLOYER}
          disabled={payerDisabled}
          required
        >
          <SelectTrigger id={fieldId("payer")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {payers.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={fieldId("amount")}>
            {i18n.insurances.label.amount} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input
            id={fieldId("amount")}
            name="amount"
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            step={amountStep(decimals)}
            min="0"
            defaultValue={
              isNullish(amount) || isNullish(decimals)
                ? undefined
                : convertUlpsToString({ ulps: amount.amount, decimals })
            }
            required
            {...testId(testIds.pensions.amount)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={fieldId("currency")}>
            {i18n.core.label.currency} <span aria-hidden="true">*</span>
          </FieldLabel>
          <CurrencyCombobox
            id={fieldId("currency")}
            name="currency"
            value={currency}
            onValueChange={(code) => setCurrency(code ?? currency)}
          />
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor={fieldId("periodicity")}>
          {i18n.insurances.label.periodicity} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Select
          items={periodicities}
          name="periodicity"
          defaultValue={amount?.periodicity ?? ContributionPeriodicity.MONTHLY}
          required
        >
          <SelectTrigger id={fieldId("periodicity")} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {periodicities.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
    </FieldGroup>
  );
};

export const IndividualContributionAmountDatesFields = ({
  amount,
  onStartOnChange,
  endOnDisabled = false,
}: {
  amount?: Pick<IndividualContributionAmount, "startOn" | "endOn">;
  onStartOnChange?: (startOn: string) => void;
  endOnDisabled?: boolean;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={fieldId("startOn")}>
          {i18n.insurances.label.start_on} <span aria-hidden="true">*</span>
        </FieldLabel>
        <InputDate
          id={fieldId("startOn")}
          name="startOn"
          defaultValue={isNullish(amount) ? undefined : toLocalDateString(amount.startOn)}
          onChange={({ target: { value } }) => onStartOnChange?.(value)}
          required
          {...testId(testIds.pensions.startOn)}
        />
      </Field>

      <Field>
        <FieldLabel htmlFor={fieldId("endOn")}>{i18n.insurances.label.end_on}</FieldLabel>
        <Input
          id={fieldId("endOn")}
          name="endOn"
          type="date"
          defaultValue={isNullish(amount?.endOn) ? undefined : toLocalDateString(amount.endOn)}
          disabled={endOnDisabled}
        />
      </Field>
    </div>
  );
};

export const IndividualContributionAmountCodeField = ({
  amount,
  disabled = false,
}: {
  amount?: Pick<IndividualContributionAmount, "code">;
  disabled?: boolean;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{i18n.insurances.label.code}</FieldLabel>
      <Input id={id} name="code" defaultValue={amount?.code ?? undefined} disabled={disabled} />
    </Field>
  );
};
