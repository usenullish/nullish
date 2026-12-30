import { describe, expect, test } from "bun:test";
import { ChatRequestSchema } from "../../src/server/api/chat";
import { CHAT_MESSAGE_MAX_LENGTH } from "../../src/server/constants/chat";

describe("ChatRequestSchema", () => {
  const parse = (message: string) =>
    ChatRequestSchema.safeParse({ domain: { type: "unscoped" }, message });

  test("accepts a message of the maximum length", () => {
    expect(parse("a".repeat(CHAT_MESSAGE_MAX_LENGTH)).success).toBeTrue();
  });

  test("refuses a longer message", () => {
    const { error } = parse("a".repeat(CHAT_MESSAGE_MAX_LENGTH + 1));

    expect(error?.issues.map(({ code, path }) => ({ code, path }))).toEqual([
      { code: "too_big", path: ["message"] },
    ]);
  });

  test("refuses an empty message", () => {
    expect(parse("").success).toBeFalse();
  });
});
