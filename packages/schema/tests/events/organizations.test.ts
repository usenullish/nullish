import { describe, expect, test } from "bun:test";
import { OrganizationChangesPayloadSchema } from "../../src/events/schemas/organizations";

describe("OrganizationChangesPayloadSchema", () => {
  const valid = {
    organizationId: "11111111-1111-4111-8111-111111111111",
    schema: "billing",
    table: "clients",
  };

  test("accepts an organization and a table", () => {
    expect(OrganizationChangesPayloadSchema.safeParse(valid).success).toBeTrue();
  });

  test.each(["", "org"])("rejects the organization id %p", (organizationId) => {
    expect(
      OrganizationChangesPayloadSchema.safeParse({ ...valid, organizationId }).success,
    ).toBeFalse();
  });

  test.each(["schema", "table"] as const)("rejects an empty %s", (key) => {
    expect(OrganizationChangesPayloadSchema.safeParse({ ...valid, [key]: "" }).success).toBeFalse();
  });

  test.each(["id", "userId", "data"])("rejects a payload exposing %s", (key) => {
    expect(
      OrganizationChangesPayloadSchema.safeParse({ ...valid, [key]: "value" }).success,
    ).toBeFalse();
  });
});
