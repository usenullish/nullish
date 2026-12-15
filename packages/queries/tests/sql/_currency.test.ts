import { afterAll, describe, expect, test } from "bun:test";
import { castCurrencyValue, DbSchema } from "@usenullish/nullish-schema/db";
import { eq, inArray, sql } from "drizzle-orm";
import { baseCurrencySql } from "../../src";
import { openTestDb } from "../_test-utils";

const currenciesTable = DbSchema.Core.Currencies.CurrenciesSchema;

const instance = await openTestDb();
const db = instance.connection;

afterAll(async () => {
  await instance.close();
});

describe("baseCurrencySql", () => {
  describe("decimalsShift", () => {
    const shift = async ({
      currency,
      baseCurrency,
    }: {
      currency: string;
      baseCurrency: string;
    }) => {
      const [row] = await db
        .select({ shift: baseCurrencySql.decimalsShift().mapWith(Number) })
        .from(currenciesTable)
        .innerJoin(baseCurrencySql.table, eq(baseCurrencySql.table.code, baseCurrency))
        .where(eq(currenciesTable.code, currency));
      return row?.shift;
    };

    test("returns zero for currencies with the same decimals", async () => {
      expect(await shift({ currency: "EUR", baseCurrency: "CHF" })).toBe(0);
    });

    test("returns the decimals of the base currency minus those of the currency", async () => {
      expect(await shift({ currency: "ETH", baseCurrency: "CHF" })).toBe(-16);
      expect(await shift({ currency: "JPY", baseCurrency: "CHF" })).toBe(2);
      expect(await shift({ currency: "CHF", baseCurrency: "JPY" })).toBe(-2);
    });
  });

  describe("sum", () => {
    const sum = async ({
      currencies,
      baseCurrency,
      amount,
      exchangeRate,
    }: {
      currencies: string[];
      baseCurrency: string;
      amount: bigint;
      exchangeRate: number;
    }) => {
      const [row] = await db
        .select({
          total: castCurrencyValue(
            baseCurrencySql.sum({
              amount: sql`${amount.toString()}::numeric`,
              exchangeRate: sql`${exchangeRate.toString()}::numeric`,
            }),
          ),
        })
        .from(currenciesTable)
        .innerJoin(baseCurrencySql.table, eq(baseCurrencySql.table.code, baseCurrency))
        .where(inArray(currenciesTable.code, currencies));
      return row?.total;
    };

    test("converts an amount in a currency with the same decimals", async () => {
      expect(
        await sum({
          currencies: ["EUR"],
          baseCurrency: "CHF",
          amount: 10_000n,
          exchangeRate: 0.93,
        }),
      ).toBe(9_300n);
    });

    test("converts an amount in a currency with more decimals", async () => {
      expect(
        await sum({
          currencies: ["ETH"],
          baseCurrency: "CHF",
          amount: 1_000_000_000_000_000_000n,
          exchangeRate: 3000,
        }),
      ).toBe(300_000n);
    });

    test("converts an amount in a currency with fewer decimals", async () => {
      expect(
        await sum({
          currencies: ["JPY"],
          baseCurrency: "CHF",
          amount: 1_000n,
          exchangeRate: 0.0055,
        }),
      ).toBe(550n);
    });

    test("rounds the converted amount", async () => {
      expect(
        await sum({
          currencies: ["EUR"],
          baseCurrency: "CHF",
          amount: 10_001n,
          exchangeRate: 0.93,
        }),
      ).toBe(9_301n);
    });

    test("rounds each row before summing", async () => {
      expect(
        await sum({
          currencies: ["EUR", "USD"],
          baseCurrency: "CHF",
          amount: 1n,
          exchangeRate: 0.5,
        }),
      ).toBe(2n);
    });

    test("returns zero without rows", async () => {
      expect(
        await sum({ currencies: [], baseCurrency: "CHF", amount: 10_000n, exchangeRate: 0.93 }),
      ).toBe(0n);
    });
  });
});
