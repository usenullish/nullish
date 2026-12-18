import { afterAll, describe, expect, test } from "bun:test";
import { CurrencyType } from "@usenullish/nullish-schema/db";
import { getCurrency, listCurrencies } from "../../src";
import { openTestDb } from "../_test-utils";

const instance = await openTestDb();
const db = instance.connection;

afterAll(async () => {
  await instance.close();
});

describe("getCurrency", () => {
  test("returns the currency of the code", async () => {
    const currency = await db.transaction(async (tx) => await getCurrency({ tx, code: "CHF" }));

    expect(currency).toMatchObject({ code: "CHF", type: CurrencyType.FIAT, decimals: 2 });
  });

  test("returns the decimals of a currency without minor unit", async () => {
    const currency = await db.transaction(async (tx) => await getCurrency({ tx, code: "JPY" }));

    expect(currency.decimals).toBe(0);
  });

  test("returns a crypto currency", async () => {
    const currency = await db.transaction(async (tx) => await getCurrency({ tx, code: "ETH" }));

    expect(currency).toMatchObject({ code: "ETH", type: CurrencyType.CRYPTO, decimals: 18 });
  });

  test("throws for an unknown code", async () => {
    await expect(
      db.transaction(async (tx) => await getCurrency({ tx, code: "XXX" })),
    ).rejects.toThrow();
  });
});

describe("listCurrencies", () => {
  const list = async (codes: [string, ...string[]]) => {
    const currencies = await db.transaction((tx) => listCurrencies({ tx, codes }));

    return currencies.map(({ code }) => code).toSorted();
  };

  test("returns only the currencies of the codes", async () => {
    expect(await list(["EUR", "CHF"])).toEqual(["CHF", "EUR"]);
  });

  test("returns a currency once when its code is repeated", async () => {
    expect(await list(["CHF", "CHF"])).toEqual(["CHF"]);
  });

  test("ignores an unknown code", async () => {
    expect(await list(["CHF", "unknown"])).toEqual(["CHF"]);
  });
});
