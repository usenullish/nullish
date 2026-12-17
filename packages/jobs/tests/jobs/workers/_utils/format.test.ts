import { describe, expect, test } from "bun:test";
import { CurrencyType } from "@usenullish/nullish-schema/db";
import { templateLocale, formatTemplateAmount } from "../../../../src/jobs/workers/_utils/format";

describe("templateLocale", () => {
  test("combines the language and the country", () => {
    expect(templateLocale({ language: "de", country: "CH" })).toBe("de-CH");
  });

  test("returns the language without country", () => {
    expect(templateLocale({ language: "fr", country: null })).toBe("fr");
  });
});

describe("formatTemplateAmount", () => {
  test("formats a fiat currency with its symbol", () => {
    expect(
      formatTemplateAmount({
        locale: "en-US",
        amount: 123450n,
        currency: { code: "USD", decimals: 2, type: CurrencyType.FIAT },
      }),
    ).toBe("$1,234.50");
  });

  test("formats a currency without decimals", () => {
    expect(
      formatTemplateAmount({
        locale: "en-US",
        amount: 1500n,
        currency: { code: "JPY", decimals: 0, type: CurrencyType.FIAT },
      }),
    ).toBe("¥1,500");
  });

  test("appends the code of a crypto currency", () => {
    expect(
      formatTemplateAmount({
        locale: "en-US",
        amount: 150000000n,
        currency: { code: "BTC", decimals: 8, type: CurrencyType.CRYPTO },
      }),
    ).toBe("1.5 BTC");
  });

  test("keeps the sign of a negative amount", () => {
    expect(
      formatTemplateAmount({
        locale: "en-US",
        amount: -1250n,
        currency: { code: "USD", decimals: 2, type: CurrencyType.FIAT },
      }),
    ).toBe("-$12.50");
  });
});
