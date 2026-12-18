import { describe, expect, test } from "bun:test";
import { SocialInsuranceNumberSchema } from "../../src/schemas/social-insurance-number";

describe("SocialInsuranceNumberSchema", () => {
  const messages = (value: string) =>
    SocialInsuranceNumberSchema.safeParse(value).error?.issues.map(({ message }) => message);

  test.each(["756.1234.5678.97", "756.0000.0000.02", "756.9876.5432.17"])("accepts %s", (value) => {
    expect(SocialInsuranceNumberSchema.parse(value)).toBe(value);
  });

  test("accepts a check digit of zero", () => {
    expect(SocialInsuranceNumberSchema.parse("756.0000.0000.40")).toBe("756.0000.0000.40");
  });

  test("rejects a wrong check digit", () => {
    expect(messages("756.1234.5678.98")).toEqual(["Invalid Swiss social insurance number"]);
  });

  test("rejects a mistyped digit", () => {
    expect(messages("756.1234.5679.97")).toEqual(["Invalid Swiss social insurance number"]);
  });

  test("rejects two swapped digits", () => {
    expect(messages("756.1324.5678.97")).toEqual(["Invalid Swiss social insurance number"]);
  });

  test.each(["7561234567897", "757.1234.5678.97", "756.1234.5678.9", ""])(
    "rejects the format of %p",
    (value) => {
      expect(messages(value)).toEqual(["Invalid Swiss social insurance number format"]);
    },
  );
});
