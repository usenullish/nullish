import { describe, expect, test } from "bun:test";
import {
  CreateJournalEntryRequestSchema,
  UpdateJournalEntryRequestSchema,
} from "../../src/server/api/journal";

describe.each([
  ["CreateJournalEntryRequestSchema", CreateJournalEntryRequestSchema],
  ["UpdateJournalEntryRequestSchema", UpdateJournalEntryRequestSchema],
])("%s", (_, schema) => {
  const postingsIssues = (count: number) =>
    schema
      .safeParse({ entry: {}, postings: Array.from({ length: count }, () => ({})) })
      .error?.issues.filter(({ path: [key] }) => key === "postings");

  test("does not refuse the number of postings up to 1000", () => {
    expect(postingsIssues(1000)?.some(({ code }) => code === "too_big")).toBeFalse();
  });

  test("refuses more than 1000 postings without checking each of them", () => {
    expect(postingsIssues(1001)?.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: "too_big", path: ["postings"] },
    ]);
  });
});
