import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { tryCatch } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { createOrganization, resetDb, seedUser } from "../../../../_test-utils";
import { getBaseCurrency } from "../../../../../src/jobs/workers/draft-payslips/_helpers/organization";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

describe("organization helpers", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
  });

  const setBaseCurrency = ({ id, baseCurrency }: { id: string; baseCurrency: string }) =>
    db
      .update(accountingSettings)
      .set({ baseCurrency })
      .where(eq(accountingSettings.organizationId, id));

  describe("getBaseCurrency", () => {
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
      const otherOrganizationId = await createOrganization({ db, withAddress: false });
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
});
