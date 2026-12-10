import { useId, useState } from "react";
import {
  convertStringToUlps,
  convertUlpsToString,
  isNullish,
  type Option,
  toLocalDateString,
} from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { Field, FieldGroup, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { WageTypeCombobox } from "~/components/settings/payroll/wage-types/combobox/wage-type-combobox";
import { useAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useCurrencyDecimals } from "~/kit/data/currencies.hooks";
import { amountStep } from "~/kit/utils/amount.utils";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { useCurrencies } from "~/context/contexts/currencies.context";
import { useFormatAmount } from "~/kit/format/amount.hooks";
import { useLocale } from "~/kit/locale/locale.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { replacePlaceholders } from "~/kit/i18n/i18n.utils";

type Wage = Api["Wages"]["Client"]["Wage"];

type Currency = Api["Currencies"]["Client"]["Currency"];

export type WageTypeSummary = Api["WageTypeSummaries"]["Client"]["WageTypeSummary"];

const DEFAULT_WAGE_TYPE_CODE = "1000";

export const WageTypeField = ({
  wage,
  wageTypes,
  disabled = false,
}: {
  wage?: Pick<Wage, "wageTypeId">;
  wageTypes: WageTypeSummary[];
  disabled?: boolean;
}) => {
  const { i18n } = useI18n();
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>
        {i18n.wages.label.wage_type} <span aria-hidden="true">*</span>
      </FieldLabel>
      <WageTypeCombobox
        id={id}
        name="wageTypeId"
        wageTypes={wageTypes}
        disabled={disabled}
        defaultWageTypeId={
          wage?.wageTypeId ??
          wageTypes.find(({ wageType: { code } }) => code === DEFAULT_WAGE_TYPE_CODE)?.wageType.id
        }
      />
    </Field>
  );
};

export const WageDatesFields = ({
  wage,
  onStartOnChange,
  endOnDisabled = false,
}: {
  wage?: Pick<Wage, "startOn" | "endOn">;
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
          {i18n.wages.label.start_on} <span aria-hidden="true">*</span>
        </FieldLabel>
        <Input
          id={fieldId("startOn")}
          name="startOn"
          type="date"
          defaultValue={isNullish(wage) ? undefined : toLocalDateString(wage.startOn)}
          onChange={({ target: { value } }) => onStartOnChange?.(value)}
          required
        />
      </Field>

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
    </div>
  );
};

export interface WageValues {
  quantity: string;
  unitPrice: string;
}

export const useWageValues = ({
  wage,
}: {
  wage?: Pick<Wage, "quantity" | "unitPrice" | "currency">;
}): {
  currency: Option<Currency["code"]>;
  decimals: Option<Currency["decimals"]>;
  values: WageValues;
  setValues: (values: WageValues) => void;
} => {
  const accountingSettings = useAccountingSettings();
  const currencyDecimals = useCurrencyDecimals();

  const currency = wage?.currency ?? accountingSettings?.baseCurrency;
  const decimals = currencyDecimals(currency);

  const [values, setValues] = useState<WageValues>({
    quantity: `${wage?.quantity ?? 1}`,
    unitPrice:
      isNullish(wage) || isNullish(decimals)
        ? ""
        : convertUlpsToString({ ulps: wage.unitPrice, decimals }),
  });

  return { currency, decimals, values, setValues };
};

export const WageFields = ({
  currency,
  decimals,
  values,
  setValues,
}: ReturnType<typeof useWageValues>) => {
  const { i18n } = useI18n();
  const id = useId();

  const fieldId = (name: string) => `${id}-${name}`;

  return (
    <FieldGroup>
      <input type="hidden" name="currency" value={currency ?? ""} />
      {!isNullish(decimals) && <input type="hidden" name="decimals" value={decimals} />}

      <div className="grid grid-cols-2 gap-4">
        <Field>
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
          />
        </Field>

        <Field>
          <FieldLabel htmlFor={fieldId("unitPrice")}>
            {i18n.wages.label.unit_price} ({currency}) <span aria-hidden="true">*</span>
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
          />
        </Field>
      </div>
    </FieldGroup>
  );
};

const QUANTITY_SCALE = 1000n;

export const WagePaid = ({
  currency: code,
  decimals,
  values: { quantity, unitPrice },
}: ReturnType<typeof useWageValues>) => {
  const { i18n } = useI18n();
  const currencies = useCurrencies();
  const formatAmount = useFormatAmount();
  const locale = useLocale();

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
  const perUnit = formatAmount({ currency, amount: ulps });

  if (isNullish(total) || isNullish(perUnit)) {
    return null;
  }

  return (
    <p
      key={Number(quantity) === 1 ? "single" : "quantity"}
      className="text-xs animate-in duration-300 fade-in slide-in-from-top-1"
    >
      {Number(quantity) === 1
        ? replacePlaceholders(i18n.wages.text.paid, { "{total}": total })
        : replacePlaceholders(i18n.wages.text.paid_quantity, {
            "{quantity}": new Intl.NumberFormat(locale).format(Number(quantity)),
            "{amount}": perUnit,
            "{total}": total,
          })}
    </p>
  );
};
