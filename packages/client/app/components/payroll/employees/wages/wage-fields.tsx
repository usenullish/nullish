import { useId, useState } from "react";
import { Plus } from "lucide-react";
import {
  convertStringToUlps,
  isNullish,
  type Option,
  toLocalDateString,
} from "@usenullish/nullish-common";
import { WageRecurrence } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { Button } from "~/ui/components/button";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { WageTypeCombobox } from "~/components/settings/payroll/wage-types/combobox/wage-type-combobox";
import { amountStep } from "~/kit/utils/amount.utils";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { useOptionalCurrencies } from "~/context/contexts/currencies.context";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";
import type { useWageValues } from "~/components/payroll/employees/wages/_wage-values.hooks";
import { CurrencyCombobox } from "~/components/core/currency-combobox";
import { InputDate } from "~/components/core/input-date";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/ui/components/select";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Wage = Api["Wages"]["Client"]["Wage"];

export type WageTypeSummary = Api["WageTypeSummaries"]["Client"]["WageTypeSummary"];

const DEFAULT_WAGE_TYPE_CODE = "1000";

export const findDefaultWageTypeSummary = (wageTypes: WageTypeSummary[]) =>
  wageTypes.find(({ wageType: { code } }) => code === DEFAULT_WAGE_TYPE_CODE);

export const recurrenceFromWageType = (wageType: Option<WageTypeSummary>): WageRecurrence =>
  wageType?.recurrences[0] ?? WageRecurrence.MONTHLY;

export const WageTypeField = ({
  wage,
  wageTypes,
  disabled = false,
  onWageTypeChange,
}: {
  wage?: Pick<Wage, "wageTypeId">;
  wageTypes: WageTypeSummary[];
  disabled?: boolean;
  onWageTypeChange?: (wageType: Option<WageTypeSummary>) => void;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  return (
    <Field {...testId(testIds.wages.wageType)}>
      <FieldLabel htmlFor={id}>
        {i18n.wages.label.wage_type} <span aria-hidden="true">*</span>
      </FieldLabel>
      <WageTypeCombobox
        id={id}
        name="wageTypeId"
        wageTypes={wageTypes}
        disabled={disabled}
        onWageTypeIdChange={(wageTypeId) =>
          onWageTypeChange?.(wageTypes.find(({ wageType: { id } }) => id === wageTypeId))
        }
        defaultWageTypeId={wage?.wageTypeId ?? findDefaultWageTypeSummary(wageTypes)?.wageType.id}
      />
    </Field>
  );
};

export const WageRecurrenceField = ({
  wageType,
  recurrence,
  onRecurrenceChange,
}: {
  wageType: Option<WageTypeSummary>;
  recurrence: WageRecurrence;
  onRecurrenceChange: (recurrence: WageRecurrence) => void;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  const recurrences = (wageType?.recurrences ?? []).map((value) => ({
    value,
    label: i18n.wages.recurrence[value],
  }));

  if (recurrences.length <= 1) {
    return <input type="hidden" name="recurrence" value={recurrence} />;
  }

  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {i18n.wages.label.recurrence} <span aria-hidden="true">*</span>
      </FieldLabel>
      <Select
        items={recurrences}
        name="recurrence"
        value={recurrence}
        onValueChange={(value) => onRecurrenceChange(value as WageRecurrence)}
        required
      >
        <SelectTrigger id={id} className="w-full" {...testId(testIds.wages.recurrence)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {recurrences.map(({ value, label }) => (
            <SelectItem
              key={value}
              value={value}
              {...testId(`${testIds.wages.recurrence}-${value}`)}
            >
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
};

export const WageDatesFields = ({
  wage,
  recurrence,
  onStartOnChange,
  endOnDisabled = false,
}: {
  wage?: Pick<Wage, "startOn" | "endOn">;
  recurrence: WageRecurrence;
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
          {recurrence === WageRecurrence.ONE_TIME ? i18n.wages.label.on : i18n.wages.label.start_on}{" "}
          <span aria-hidden="true">*</span>
        </FieldLabel>
        <InputDate
          id={fieldId("startOn")}
          name="startOn"
          defaultValue={isNullish(wage) ? undefined : toLocalDateString(wage.startOn)}
          onChange={({ target: { value } }) => onStartOnChange?.(value)}
          required
          {...testId(testIds.wages.startOn)}
        />
      </Field>

      {recurrence !== WageRecurrence.ONE_TIME && (
        <Field>
          <FieldLabel htmlFor={fieldId("endOn")}>{i18n.wages.label.end_on}</FieldLabel>
          <Input
            id={fieldId("endOn")}
            name="endOn"
            type="date"
            defaultValue={isNullish(wage?.endOn) ? undefined : toLocalDateString(wage.endOn)}
            disabled={endOnDisabled}
          />
        </Field>
      )}
    </div>
  );
};

export const WageFields = ({
  currency,
  setCurrency,
  decimals,
  values,
  setValues,
}: ReturnType<typeof useWageValues>) => {
  const { i18n } = useI18n();
  const id = useId();

  const [withQuantity, setWithQuantity] = useState(Number(values.quantity) !== 1);

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <FieldGroup>
      {!isNullish(decimals) && <input type="hidden" name="decimals" value={decimals} />}

      <div className="grid grid-cols-2 gap-4">
        <Field>
          <FieldLabel htmlFor={fieldId("unitPrice")}>
            {i18n.wages.label.unit_price} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input
            id={fieldId("unitPrice")}
            name="unitPrice"
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            step={amountStep(decimals)}
            min="0"
            value={values.unitPrice}
            onChange={({ target: { value } }) => setValues({ ...values, unitPrice: value })}
            required
            {...testId(testIds.wages.unitPrice)}
          />
        </Field>

        <Field {...testId(testIds.wages.currency)}>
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

      {withQuantity ? (
        <Field className="animate-in duration-300 fade-in slide-in-from-top-1">
          <FieldLabel htmlFor={fieldId("quantity")}>
            {i18n.wages.label.quantity} <span aria-hidden="true">*</span>
          </FieldLabel>
          <Input
            id={fieldId("quantity")}
            name="quantity"
            type="number"
            className={NO_SPIN_BUTTON_CLASS}
            step="0.001"
            min="0"
            value={values.quantity}
            onChange={({ target: { value } }) => setValues({ ...values, quantity: value })}
            required
            {...testId(testIds.wages.quantity)}
          />
        </Field>
      ) : (
        <div>
          <input type="hidden" name="quantity" value={values.quantity} />
          <Button
            type="button"
            variant="outline"
            onClick={() => setWithQuantity(true)}
            {...testId(testIds.wages.addQuantity)}
          >
            <Plus />
            {i18n.wages.action.add_quantity}
          </Button>
        </div>
      )}
    </FieldGroup>
  );
};

const QUANTITY_SCALE = 1000n;

export const WagePaid = ({
  currency: code,
  decimals,
  values: { quantity, unitPrice },
  recurrence,
}: ReturnType<typeof useWageValues> & { recurrence: WageRecurrence }) => {
  const { i18n } = useI18n();
  const currencies = useOptionalCurrencies();
  const formatAmount = useFormatAmount();

  const currency = currencies?.find((currency) => currency.code === code);

  if (isNullish(currency) || isNullish(decimals) || quantity === "" || unitPrice === "") {
    return null;
  }

  const ulps = convertStringToUlps({ amount: unitPrice, decimals });
  const scaledQuantity = Math.round(Number(quantity) * Number(QUANTITY_SCALE));

  if (typeof ulps !== "bigint" || !Number.isFinite(scaledQuantity)) {
    return null;
  }

  const amount = (BigInt(scaledQuantity) * ulps + QUANTITY_SCALE / 2n) / QUANTITY_SCALE;

  const total = formatAmount({ currency, amount });

  if (isNullish(total)) {
    return null;
  }

  return (
    <p key={recurrence} className="text-xs animate-in duration-300 fade-in slide-in-from-top-1">
      {replacePlaceholders(
        {
          [WageRecurrence.MONTHLY]: i18n.wages.text.paid_every_month,
          [WageRecurrence.YEARLY]: i18n.wages.text.paid_every_year,
          [WageRecurrence.ONE_TIME]: i18n.wages.text.paid_once,
        }[recurrence],
        { "{total}": total },
      )}
    </p>
  );
};
