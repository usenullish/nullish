import { useId } from "react";
import type { Api } from "@usenullish/nullish-schema/server";
import { EXCHANGE_RATE_DECIMALS } from "@usenullish/nullish-schema/db";
import { Field, FieldLabel } from "~/ui/components/field";
import { Input } from "~/ui/components/input";
import { NO_SPIN_BUTTON_CLASS } from "~/kit/utils/input.utils";

type Currency = Api["Currencies"]["Client"]["Currency"];

export const ExchangeRatesFields = ({ currencies }: { currencies: Currency["code"][] }) => (
  <div className="flex flex-col gap-4">
    {currencies.map((currency) => (
      <ExchangeRateField key={currency} currency={currency} />
    ))}
  </div>
);

const ExchangeRateField = ({ currency }: { currency: Currency["code"] }) => {
  const exchangeRateId = useId();

  return (
    <Field>
      <FieldLabel htmlFor={exchangeRateId}>{currency}</FieldLabel>
      <input type="hidden" name="currency" value={currency} />
      <Input
        id={exchangeRateId}
        name="exchangeRate"
        type="number"
        step={10 ** -EXCHANGE_RATE_DECIMALS}
        min="0"
        className={NO_SPIN_BUTTON_CLASS}
        required
      />
    </Field>
  );
};
