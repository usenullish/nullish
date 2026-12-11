import { currencyCodeReference } from "./core/currencies";
import { numeric } from "./_common";
import { vatRateIdReferenceOptional } from "./core/vat";
import { EXCHANGE_RATE_DECIMALS, EXCHANGE_RATE_PRECISION } from "../constants/currencies";

export const currencyFields = () => ({
  currency: currencyCodeReference(),
  exchangeRate: numeric({
    precision: EXCHANGE_RATE_PRECISION,
    scale: EXCHANGE_RATE_DECIMALS,
  })
    .notNull()
    .default(1),
});

export const monetaryFields = () => ({
  vatRateId: vatRateIdReferenceOptional(),
  ...currencyFields(),
});
