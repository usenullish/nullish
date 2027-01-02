import { describe, expect, test } from "bun:test";
import { BigIntCodec } from "../../src/schemas/bigint";

describe("BigIntCodec", () => {
  test.each([
    ["0", 0n],
    ["14202", 14202n],
    ["-14202", -14202n],
    [" 14202 ", 14202n],
    ["9007199254740993", 9007199254740993n],
  ])("decodes %p", (value, expected) => {
    expect(BigIntCodec.parse({ __bigint__: value })).toBe(expected);
  });

  test.each(["142.02", "142,02", "14'202", "1e5", "0x10", "-", "CHF 142"])(
    "rejects %p with a message on the field",
    (value) => {
      const { success, error } = BigIntCodec.safeParse({ __bigint__: value });

      expect(success).toBeFalse();
      expect(error?.issues).toHaveLength(1);
      expect(error?.issues[0]?.path).toEqual(["__bigint__"]);
      expect(error?.issues[0]?.message).toContain("Must be a whole number");
    },
  );

  test("rejects an empty value", () => {
    expect(BigIntCodec.safeParse({ __bigint__: "" }).success).toBeFalse();
  });

  test("encodes a negative amount", () => {
    expect(BigIntCodec.encode(-14202n)).toEqual({ __bigint__: "-14202" });
  });
});
