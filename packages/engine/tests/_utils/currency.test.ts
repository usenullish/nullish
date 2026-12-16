import { describe, expect, test } from "bun:test";
import { toBaseAmount, toSignedBaseAmount } from "../../src/_utils/currency";

describe("_utils/currency", () => {
  describe("toBaseAmount", () => {
    test("converts an amount with the exchange rate", () => {
      expect(toBaseAmount({ amount: 100000n, exchangeRate: 0.93, decimalsShift: 0 })).toBe(93000n);
    });

    test("keeps an amount with a rate of one", () => {
      expect(toBaseAmount({ amount: 12345n, exchangeRate: 1, decimalsShift: 0 })).toBe(12345n);
    });

    test("converts zero to zero", () => {
      expect(toBaseAmount({ amount: 0n, exchangeRate: 0.93, decimalsShift: 0 })).toBe(0n);
    });

    test("converts with a rate of ten decimals", () => {
      expect(toBaseAmount({ amount: 600000n, exchangeRate: 0.9300016, decimalsShift: 0 })).toBe(
        558001n,
      );
    });

    test("rounds down below the half", () => {
      expect(toBaseAmount({ amount: 14n, exchangeRate: 0.1, decimalsShift: 0 })).toBe(1n);
    });

    test("rounds the half up", () => {
      expect(toBaseAmount({ amount: 15n, exchangeRate: 0.1, decimalsShift: 0 })).toBe(2n);
    });

    test("scales up to a base currency with more decimals", () => {
      expect(toBaseAmount({ amount: 1000n, exchangeRate: 0.0055, decimalsShift: 2 })).toBe(550n);
    });

    test("scales down to a base currency with fewer decimals", () => {
      expect(toBaseAmount({ amount: 12345n, exchangeRate: 1, decimalsShift: -2 })).toBe(123n);
    });

    test("rounds the half up when scaling down", () => {
      expect(toBaseAmount({ amount: 12350n, exchangeRate: 1, decimalsShift: -2 })).toBe(124n);
    });
  });

  describe("toSignedBaseAmount", () => {
    test("converts a positive amount like toBaseAmount", () => {
      expect(
        toSignedBaseAmount({ amount: 600000n, exchangeRate: 0.9300016, decimalsShift: 0 }),
      ).toBe(558001n);
    });

    test("converts zero to zero", () => {
      expect(toSignedBaseAmount({ amount: 0n, exchangeRate: 0.93, decimalsShift: 0 })).toBe(0n);
    });

    test("rounds a negative amount below the half toward zero", () => {
      expect(toSignedBaseAmount({ amount: -14n, exchangeRate: 0.1, decimalsShift: 0 })).toBe(-1n);
    });

    test("rounds a negative half away from zero", () => {
      expect(toSignedBaseAmount({ amount: -15n, exchangeRate: 0.1, decimalsShift: 0 })).toBe(-2n);
    });

    test("rounds a negative amount above the half away from zero", () => {
      expect(
        toSignedBaseAmount({ amount: -100000n, exchangeRate: 0.9400067, decimalsShift: 0 }),
      ).toBe(-94001n);
    });

    test("scales a negative amount to a base currency with more decimals", () => {
      expect(toSignedBaseAmount({ amount: -1000n, exchangeRate: 0.0055, decimalsShift: 2 })).toBe(
        -550n,
      );
    });

    test("scales a negative amount down to a base currency with fewer decimals", () => {
      expect(toSignedBaseAmount({ amount: -12350n, exchangeRate: 1, decimalsShift: -2 })).toBe(
        -124n,
      );
    });
  });
});
