import { describe, expect, test } from "bun:test";
import {
  CheckConstraint,
  ExclusionConstraint,
  UniqueConstraint,
} from "@usenullish/nullish-schema/db";
import { ViolationSchema } from "../../src/schemas/errors";

describe("ViolationSchema", () => {
  test("reads the rule violation in the cause of a failed query", () => {
    const err = new Error("Failed query", {
      cause: { errno: "R0001", message: "No period covers date 2026-03-01" },
    });

    const result = ViolationSchema.safeParse(err);

    expect(result.success).toBeTrue();
    expect(result.data?.message).toBe("No period covers date 2026-03-01");
  });

  test("reads a rule violation raised when the transaction commits", () => {
    const err = Object.assign(new Error("The journal entry does not balance"), { errno: "R0001" });

    const result = ViolationSchema.safeParse(err);

    expect(result.success).toBeTrue();
    expect(result.data?.message).toBe("The journal entry does not balance");
  });

  test.each(Object.values(CheckConstraint))(
    "reads the check %s without the message of the database",
    (constraint) => {
      const message = `new row for relation "postings" violates check constraint "${constraint}"`;
      const err = new Error("Failed query", { cause: { errno: "23514", constraint, message } });

      const { data } = ViolationSchema.safeParse(err);

      expect(data?.constraint).toBe(constraint);
      expect(data?.message).not.toContain(constraint);
    },
  );

  test("ignores a check which is not listed", () => {
    const err = new Error("Failed query", {
      cause: { errno: "23514", constraint: "unknown_check", message: "Check failed" },
    });

    expect(ViolationSchema.safeParse(err).success).toBeFalse();
  });

  test.each(Object.values(UniqueConstraint))(
    "reads the unique violation %s without the message of the database",
    (constraint) => {
      const message = `duplicate key value violates unique constraint "${constraint}"`;
      const err = new Error("Failed query", { cause: { errno: "23505", constraint, message } });

      const { data } = ViolationSchema.safeParse(err);

      expect(data?.constraint).toBe(constraint);
      expect(data?.message).not.toContain(constraint);
    },
  );

  test("ignores a unique violation which is not listed", () => {
    const err = new Error("Failed query", {
      cause: { errno: "23505", constraint: "unknown_uidx", message: "Duplicate key" },
    });

    expect(ViolationSchema.safeParse(err).success).toBeFalse();
  });

  test.each(Object.values(ExclusionConstraint))(
    "reads the exclusion violation %s without the message of the database",
    (constraint) => {
      const message = `conflicting key value violates exclusion constraint "${constraint}"`;
      const err = new Error("Failed query", { cause: { errno: "23P01", constraint, message } });

      const { data } = ViolationSchema.safeParse(err);

      expect(data?.constraint).toBe(constraint);
      expect(data?.message).not.toContain(constraint);
    },
  );

  test("ignores an exclusion violation which is not listed", () => {
    const err = new Error("Failed query", {
      cause: { errno: "23P01", constraint: "unknown_no_overlap", message: "Conflicting key" },
    });

    expect(ViolationSchema.safeParse(err).success).toBeFalse();
  });

  test("ignores another database error", () => {
    const err = new Error("Failed query", { cause: { errno: "40001", message: "Conflict" } });

    expect(ViolationSchema.safeParse(err).success).toBeFalse();
  });

  test("ignores a rule violation without message", () => {
    const err = new Error("Failed query", { cause: { errno: "R0001", message: "" } });

    expect(ViolationSchema.safeParse(err).success).toBeFalse();
  });

  test("ignores an error that is not from the database", () => {
    expect(ViolationSchema.safeParse(new Error("Unexpected")).success).toBeFalse();
  });
});
