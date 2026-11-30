import { describe, expect, test } from "bun:test";
import * as z from "zod";
import { withHttps } from "../../src/utils/strings";

describe("withHttps", () => {
  const schema = withHttps(z.url({ protocol: /^https?$/ }).nullish());

  test.each([
    ["fluster.io", "https://fluster.io"],
    ["www.fluster.io", "https://www.fluster.io"],
    ["fluster.io/?u=https://example.com", "https://fluster.io/?u=https://example.com"],
    ["https://fluster.io", "https://fluster.io"],
    ["http://fluster.io", "http://fluster.io"],
    ["HTTPS://fluster.io", "HTTPS://fluster.io"],
  ])("parses %p to %p", (value, expected) => {
    expect(schema.parse(value)).toBe(expected);
  });

  test.each([[null], [undefined]])("keeps %p", (value) => {
    expect(schema.parse(value)).toBe(value);
  });

  test.each([["my site"], ["ftp://fluster.io"], [""]])("rejects %p", (value) => {
    expect(schema.safeParse(value).success).toBeFalse();
  });
});
