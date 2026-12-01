import { MigrationProvider } from "@usenullish/nullish-schema/db";
import { describe, expect, test } from "bun:test";
import { createForeignAccountingProvider } from "../src/factory";
import { Banana } from "../src/providers/banana";
import { Bexio } from "../src/providers/bexio";

describe("createForeignAccountingProvider", () => {
  const create = (provider: MigrationProvider) => {
    const result = createForeignAccountingProvider({ provider });

    if (result.status === "error") {
      throw result.err;
    }

    return result.result;
  };

  test("creates Bexio", () => {
    expect(create(MigrationProvider.BEXIO)).toBeInstanceOf(Bexio);
  });

  test("creates Banana", () => {
    expect(create(MigrationProvider.BANANA)).toBeInstanceOf(Banana);
  });

  test.each(Object.values(MigrationProvider))("creates %s with its own name", (provider) => {
    expect(create(provider).name).toBe(provider);
  });

  test("returns an error for an unsupported provider", () => {
    const { status } = createForeignAccountingProvider({
      provider: "unknown" as MigrationProvider,
    });

    expect(status).toBe("error");
  });
});
