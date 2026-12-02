import { describe, expect, test } from "bun:test";
import { Bexio } from "../../src/providers/bexio";

describe("Bexio", () => {
  test("keeps the default account types of the balances", () => {
    expect(Bexio.create().getBalancesFilter()).toBeNull();
  });
});
