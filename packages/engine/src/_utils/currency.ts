import { createTokenSchema, divideAndRoundToNearest } from "@usenullish/nullish-common";
import { EXCHANGE_RATE_DECIMALS } from "@usenullish/nullish-schema/db";

export const toBaseAmount = ({
  amount,
  exchangeRate,
  decimalsShift,
}: {
  amount: bigint;
  exchangeRate: number;
  decimalsShift: number;
}): bigint => {
  const EXCHANGE_RATE_SCALE = 10n ** BigInt(EXCHANGE_RATE_DECIMALS);

  const value = amount * scaleExchangeRate(exchangeRate);

  if (decimalsShift < 0) {
    return divideAndRoundToNearest({
      value,
      divisor: EXCHANGE_RATE_SCALE * 10n ** BigInt(-decimalsShift),
    });
  }

  return divideAndRoundToNearest({
    value: value * 10n ** BigInt(decimalsShift),
    divisor: EXCHANGE_RATE_SCALE,
  });
};

const scaleExchangeRate = (rate: number): bigint => {
  const exchangeRateSchema = createTokenSchema({
    decimals: EXCHANGE_RATE_DECIMALS,
  });
  return exchangeRateSchema.parse(rate.toFixed(EXCHANGE_RATE_DECIMALS));
};

// Rounded half away from zero like ROUND in the balance trigger, which toBaseAmount only does for
// positive amounts: -94000.67 is -94001, where toBaseAmount gives -94000.
export const toSignedBaseAmount = ({
  amount,
  ...rest
}: Parameters<typeof toBaseAmount>[0]): bigint => {
  if (amount < 0n) {
    return -toBaseAmount({ amount: -amount, ...rest });
  }

  return toBaseAmount({ amount, ...rest });
};
