import { assertNonNullish, formatAmount, isNullish } from "@usenullish/nullish-common";
import { CurrencyType } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";

type Organization = Records["Core"]["Organizations"]["Select"];
type Currency = Records["Core"]["Currencies"]["Select"];
type TemplateContent = Records["Core"]["TemplateContents"]["Select"];

export const templateLocale = ({
  language,
  country,
}: {
  language: TemplateContent["language"];
  country: Organization["country"];
}): string => (isNullish(country) ? language : `${language}-${country}`);

export const formatTemplateAmount = ({
  locale,
  amount,
  currency,
}: {
  locale: string;
  amount: bigint;
  currency: Pick<Currency, "code" | "decimals" | "type">;
}): string => {
  const formatted = formatAmount({
    locale,
    amount,
    currency: {
      code: currency.code,
      decimals: currency.decimals,
      iso: currency.type !== CurrencyType.CRYPTO,
    },
  });

  assertNonNullish(
    formatted,
    `Unexpected error while preparing PDF: Amount ${amount} cannot be formatted.`,
  );

  return formatted;
};
