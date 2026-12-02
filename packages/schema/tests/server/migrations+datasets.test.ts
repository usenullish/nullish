import { describe, expect, test } from "bun:test";
import { UploadBundleRequestSchema } from "../../src/server/api/migrations+datasets";
import { MigrationDatasetType } from "../../src/db/constants/migrations";

describe("UploadBundleRequestSchema", () => {
  const file = new File(["{}"], "banana.jcsv");

  test("turns a single type into a list of one dataset", () => {
    const result = UploadBundleRequestSchema.safeParse({
      file,
      types: MigrationDatasetType.CLIENTS,
    });

    expect(result.success).toBeTrue();
    expect(result.data?.datasets).toEqual([{ type: MigrationDatasetType.CLIENTS }]);
  });

  test("gives the date to the balances only", () => {
    const result = UploadBundleRequestSchema.safeParse({
      file,
      types: [
        MigrationDatasetType.ACCOUNTS,
        MigrationDatasetType.CLIENTS,
        MigrationDatasetType.BALANCES,
      ],
      validOn: "2026-06-30",
    });

    expect(result.success).toBeTrue();
    expect(result.data?.datasets).toEqual([
      { type: MigrationDatasetType.ACCOUNTS },
      { type: MigrationDatasetType.CLIENTS },
      { type: MigrationDatasetType.BALANCES, validOn: new Date(Date.UTC(2026, 5, 30)) },
    ]);
  });

  test("rejects the balances without a date", () => {
    const result = UploadBundleRequestSchema.safeParse({
      file,
      types: [MigrationDatasetType.ACCOUNTS, MigrationDatasetType.BALANCES],
    });

    expect(result.success).toBeFalse();
    expect(result.error?.issues.map(({ path }) => path)).toEqual([["validOn"]]);
  });

  test("rejects an unknown type", () => {
    const result = UploadBundleRequestSchema.safeParse({ file, types: ["unknown"] });

    expect(result.success).toBeFalse();
  });
});
