import { useId } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { EXCHANGE_RATE_DECIMALS } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { useCurrenciesUi } from "~/kit/data/currencies.hooks";
import { useI18n } from "~/kit/i18n/i18n.context";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";
import { testId } from "~/kit/tests/test.utils";
import { testIds } from "~/kit/tests/test-ids.constants";

type Currency = Api["Currencies"]["Client"]["Currency"];

export const ExchangeRatesFields = ({ currencies }: { currencies: Currency["code"][] }) => (
  <div className="flex flex-col gap-4">
    {currencies.map((currency) => (
      <ExchangeRateFields key={currency} currency={currency} />
    ))}
  </div>
);

const ExchangeRateFields = ({ currency }: { currency: Currency["code"] }) => {
  const { i18n } = useI18n();
  const { currencies } = useCurrenciesUi();
  const currencyId = useId();

  const label =
    currencies.find((currencyUi) => currencyUi.currency.code === currency)?.label ?? currency;
  const exchangeRateId = useId();

  return (
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor={currencyId}>{i18n.core.label.currency}</FieldLabel>
        <input type="hidden" name="currency" value={currency} />
        <Input id={currencyId} value={label} disabled readOnly />
      </Field>

      <Field>
        <FieldLabel htmlFor={exchangeRateId}>{i18n.core.label.exchange_rate}</FieldLabel>
        <Input
          id={exchangeRateId}
          name="exchangeRate"
          type="number"
          step={10 ** -EXCHANGE_RATE_DECIMALS}
          min="0"
          className={NO_SPIN_BUTTON_CLASS}
          required
          {...testId(testIds.batches.exchangeRate)}
        />
      </Field>
    </div>
  );
};
