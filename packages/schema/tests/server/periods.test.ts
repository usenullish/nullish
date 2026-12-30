import { describe, expect, test } from "bun:test";
import { PeriodStatus } from "../../src/db";
import { CreatePeriodRequestSchema } from "../../src/server/api/periods";

describe("CreatePeriodRequestSchema", () => {
  const values = {
    startOn: { __date__: "2026-01-01" },
    endOn: { __date__: "2026-12-31" },
  };

  test("accepts a period without a status", () => {
    expect(CreatePeriodRequestSchema.safeParse(values).success).toBeTrue();
  });

  test("ignores the status so that a period cannot be created as closed", () => {
    expect(
      CreatePeriodRequestSchema.parse({ ...values, status: PeriodStatus.CLOSED }),
    ).not.toHaveProperty("status");
  });
});
