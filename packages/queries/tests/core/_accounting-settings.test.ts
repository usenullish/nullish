import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { tryCatch } from "@usenullish/nullish-common";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { getBaseCurrency } from "../../src";
import { createOrganization, openTestDb, resetDb, seedUser } from "../_test-utils";

const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

const instance = await openTestDb();
const db = instance.connection;

describe("getBaseCurrency", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await instance.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db });
  });

  const setBaseCurrency = ({ id, baseCurrency }: { id: string; baseCurrency: string }) =>
    db
      .update(accountingSettings)
      .set({ baseCurrency })
      .where(eq(accountingSettings.organizationId, id));

  test("returns CHF for a new organization", async () => {
    const baseCurrency = await db.transaction((tx) => getBaseCurrency({ tx, organizationId }));

    expect(baseCurrency).toBe("CHF");
  });

  test("returns the base currency set in the accounting settings", async () => {
    await setBaseCurrency({ id: organizationId, baseCurrency: "EUR" });

    const baseCurrency = await db.transaction((tx) => getBaseCurrency({ tx, organizationId }));

    expect(baseCurrency).toBe("EUR");
  });

  test("returns the base currency of the given organization only", async () => {
    const otherOrganizationId = await createOrganization({ db });
    await setBaseCurrency({ id: otherOrganizationId, baseCurrency: "EUR" });

    const baseCurrency = await db.transaction((tx) => getBaseCurrency({ tx, organizationId }));
    const otherBaseCurrency = await db.transaction((tx) =>
      getBaseCurrency({ tx, organizationId: otherOrganizationId }),
    );

    expect(baseCurrency).toBe("CHF");
    expect(otherBaseCurrency).toBe("EUR");
  });

  test("rejects for an organization that does not exist", async () => {
    const result = await tryCatch(() =>
      db.transaction((tx) => getBaseCurrency({ tx, organizationId: crypto.randomUUID() })),
    );

    expect(result.status).toBe("error");
  });
});
