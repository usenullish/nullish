import { describe, expect, test } from "bun:test";
import { formatUrl } from "../../src/format/url";

describe("formatUrl", () => {
  test.each([
    ["https://fluster.io", "fluster.io"],
    ["HTTPS://fluster.io", "fluster.io"],
    ["https://www.fluster.io/about", "www.fluster.io/about"],
    ["https://fluster.io/?u=https://example.com", "fluster.io/?u=https://example.com"],
    ["fluster.io", "fluster.io"],
  ])("formats %p to %p", (url, expected) => {
    expect(formatUrl(url)).toBe(expected);
  });
});
