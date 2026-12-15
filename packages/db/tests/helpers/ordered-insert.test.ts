import { describe, expect, test } from "bun:test";
import { withOrderedInsert, withOrderedValue } from "../../src/helpers/ordered-insert";

describe("withOrderedValue", () => {
  test("creates the value its index of milliseconds after the creation date", () => {
    expect(
      withOrderedValue({
        value: { name: "a" },
        createdAt: new Date("2026-03-31T10:00:00.000Z"),
        index: 3,
      }),
    ).toEqual({ name: "a", createdAt: new Date("2026-03-31T10:00:00.003Z") });
  });

  test("overrides the creation date of the value", () => {
    const createdAt = new Date("2026-03-31T10:00:00.000Z");

    expect(
      withOrderedValue({
        value: { name: "a", createdAt: new Date("2020-01-01") },
        createdAt,
        index: 0,
      }),
    ).toEqual({ name: "a", createdAt });
  });
});

describe("withOrderedInsert", () => {
  test("creates the values one millisecond apart in their order", () => {
    const createdAt = new Date("2026-03-31T10:00:00.000Z");

    expect(withOrderedInsert({ values: [{ name: "a" }, { name: "b" }], createdAt })).toEqual([
      { name: "a", createdAt: new Date("2026-03-31T10:00:00.000Z") },
      { name: "b", createdAt: new Date("2026-03-31T10:00:00.001Z") },
    ]);
  });

  test("overrides the creation date of the values", () => {
    const createdAt = new Date("2026-03-31T10:00:00.000Z");

    expect(
      withOrderedInsert({
        values: [{ name: "a", createdAt: new Date("2020-01-01") }],
        createdAt,
      }),
    ).toEqual([{ name: "a", createdAt }]);
  });

  test("returns no values for none", () => {
    expect(withOrderedInsert({ values: [], createdAt: new Date() })).toEqual([]);
  });
});
