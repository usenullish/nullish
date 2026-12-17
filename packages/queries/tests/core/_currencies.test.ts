import { afterAll, describe, expect, test } from "bun:test";
import { CurrencyType } from "@usenullish/nullish-schema/db";
import { getCurrency } from "../../src";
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
