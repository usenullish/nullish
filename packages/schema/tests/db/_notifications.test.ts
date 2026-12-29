import { describe, expect, test } from "bun:test";
import { DbNotificationSchema } from "../../src/db/_notifications";

describe("MembershipDeletionsSchema", () => {
  const valid = {
    organizationId: "11111111-1111-4111-8111-111111111111",
    userId: "user-1",
    streamId: "22222222-2222-4222-8222-222222222222",
  };

  const isValid = (payload: unknown): boolean =>
    DbNotificationSchema.Core.MembershipDeletionsSchema.safeParse(payload).success;

  test("accepts an organization, a user and a stream", () => {
    expect(isValid(valid)).toBeTrue();
  });

  test("accepts a deletion made without a stream", () => {
    expect(isValid({ ...valid, streamId: null })).toBeTrue();
  });

  test.each(["organizationId", "userId", "streamId"] as const)(
    "rejects a payload without %s",
    (key) => {
      expect(isValid({ ...valid, [key]: undefined })).toBeFalse();
    },
  );

  test.each(["id", "role", "data"])("rejects a payload exposing %s", (key) => {
    expect(isValid({ ...valid, [key]: "value" })).toBeFalse();
  });
});

describe("DbNotificationSchema", () => {
  const valid = {
    organizationId: "11111111-1111-4111-8111-111111111111",
    schema: "billing",
    table: "clients",
    streamId: "22222222-2222-4222-8222-222222222222",
  };

  test("accepts an organization, a table and a stream", () => {
    expect(DbNotificationSchema.Core.OrganizationChangesSchema.safeParse(valid).success).toBeTrue();
  });

  test("accepts a change made without a stream", () => {
    expect(
      DbNotificationSchema.Core.OrganizationChangesSchema.safeParse({
        ...valid,
        streamId: null,
      }).success,
    ).toBeTrue();
  });

  test.each([undefined, "", "stream"])("rejects the stream id %p", (streamId) => {
    expect(
      DbNotificationSchema.Core.OrganizationChangesSchema.safeParse({
        ...valid,
        streamId,
      }).success,
    ).toBeFalse();
  });

  test.each(["", "org"])("rejects the organization id %p", (organizationId) => {
    expect(
      DbNotificationSchema.Core.OrganizationChangesSchema.safeParse({
        ...valid,
        organizationId,
      }).success,
    ).toBeFalse();
  });

  test.each(["schema", "table"] as const)("rejects an empty %s", (key) => {
    expect(
      DbNotificationSchema.Core.OrganizationChangesSchema.safeParse({
        ...valid,
        [key]: "",
      }).success,
    ).toBeFalse();
  });

  test.each(["id", "userId", "data"])("rejects a payload exposing %s", (key) => {
    expect(
      DbNotificationSchema.Core.OrganizationChangesSchema.safeParse({
        ...valid,
        [key]: "value",
      }).success,
    ).toBeFalse();
  });
});
