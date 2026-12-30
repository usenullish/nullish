import { describe, expect, test } from "bun:test";
import {
  CreateWageTypeRequestSchema,
  UpdateWageTypeRequestSchema,
} from "../../src/server/api/wage-types";
import { WageTypeContribution } from "../../src/db/constants/wage-types";
import { WageRecurrence } from "../../src/db/constants/wages";

describe.each([
  ["CreateWageTypeRequestSchema", CreateWageTypeRequestSchema],
  ["UpdateWageTypeRequestSchema", UpdateWageTypeRequestSchema],
])("%s", (_, schema) => {
  describe.each([
    ["contributions", Object.values(WageTypeContribution)],
    ["recurrences", Object.values(WageRecurrence)],
  ])("%s", (field, values) => {
    const fieldIssues = (items: string[]) =>
      schema
        .safeParse({ [field]: items })
        .error?.issues.filter(({ path: [key] }) => key === field)
        .map(({ code, path }) => ({ code, path }));

    test("accepts every value", () => {
      expect(fieldIssues(values)).toEqual([]);
    });

    test("refuses more items than values without checking each of them", () => {
      expect(fieldIssues([...values, "unknown"])).toEqual([{ code: "too_big", path: [field] }]);
    });
  });
});
