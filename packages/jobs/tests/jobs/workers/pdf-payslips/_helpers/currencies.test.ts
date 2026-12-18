import { afterAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { envDbUrl } from "@usenullish/nullish-env";
import { listCurrencies } from "../../../../../src/jobs/workers/pdf-payslips/_helpers/currencies";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("listCurrencies", () => {
  afterAll(async () => {
    await client.close();
  });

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
