import { describe, expect, test } from "bun:test";
import { RuleViolationSchema } from "../../src/schemas/errors";

describe("RuleViolationSchema", () => {
  test("reads the rule violation in the cause of a failed query", () => {
    const err = new Error("Failed query", {
      cause: { errno: "R0001", message: "No period covers date 2026-03-01" },
    });

    const result = RuleViolationSchema.safeParse(err);

    expect(result.success).toBeTrue();
    expect(result.data?.message).toBe("No period covers date 2026-03-01");
  });

  test("reads a rule violation raised when the transaction commits", () => {
    const err = Object.assign(new Error("The journal entry does not balance"), { errno: "R0001" });

    const result = RuleViolationSchema.safeParse(err);

    expect(result.success).toBeTrue();
    expect(result.data?.message).toBe("The journal entry does not balance");
  });

  test("ignores another database error", () => {
    const err = new Error("Failed query", { cause: { errno: "40001", message: "Conflict" } });

    expect(RuleViolationSchema.safeParse(err).success).toBeFalse();
  });

  test("ignores a rule violation without message", () => {
    const err = new Error("Failed query", { cause: { errno: "R0001", message: "" } });

    expect(RuleViolationSchema.safeParse(err).success).toBeFalse();
  });

  test("ignores an error that is not from the database", () => {
    expect(RuleViolationSchema.safeParse(new Error("Unexpected")).success).toBeFalse();
  });
});
