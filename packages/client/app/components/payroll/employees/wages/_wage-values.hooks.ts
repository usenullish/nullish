import { useState } from "react";
import { convertUlpsToString, isNullish, type Option } from "@usenullish/nullish-common";
import type { Api } from "@usenullish/nullish-schema/server";
import { useOptionalAccountingSettings } from "~/context/contexts/accounting-settings.context";
import { useCurrencyDecimals } from "~/kit/data/currencies.hooks";

type Wage = Api["Wages"]["Client"]["Wage"];

type Currency = Api["Currencies"]["Client"]["Currency"];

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
  setCurrency: (currency: Option<Currency["code"]>) => void;
  decimals: Option<Currency["decimals"]>;
  values: WageValues;
  setValues: (values: WageValues) => void;
} => {
  const accountingSettings = useOptionalAccountingSettings();
  const currencyDecimals = useCurrencyDecimals();

  const [currency, setCurrency] = useState<Option<Currency["code"]>>(
    wage?.currency ?? accountingSettings?.baseCurrency,
  );
  const decimals = currencyDecimals(currency);

  const [values, setValues] = useState<WageValues>({
    quantity: `${wage?.quantity ?? 1}`,
    unitPrice:
      isNullish(wage) || isNullish(decimals)
        ? ""
        : convertUlpsToString({ ulps: wage.unitPrice, decimals }),
  });

  return { currency, setCurrency, decimals, values, setValues };
};
