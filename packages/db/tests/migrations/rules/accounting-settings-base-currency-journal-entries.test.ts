import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  accountingSettings,
  accountingSettingsRow,
  causeMessage,
  createJournalEntry,
  createOrganization,
  createPeriod,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_accounting_settings_base_currency_journal_entries", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
  });

  test("allows changing base_currency before the organization has any journal entry", async () => {
    const settings = await accountingSettingsRow(db, organizationId);

    const [updated] = await db
      .update(accountingSettings)
      .set({ baseCurrency: "EUR" })
      .where(eq(accountingSettings.id, settings.id))
      .returning();

    expect(updated?.baseCurrency).toBe("EUR");
  });

  test("rejects changing base_currency once the organization has a journal entry", async () => {
    const settings = await accountingSettingsRow(db, organizationId);
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    await createJournalEntry(db, organizationId, new Date("2026-01-15"));

    const error = await db
      .update(accountingSettings)
      .set({ baseCurrency: "EUR" })
      .where(eq(accountingSettings.id, settings.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain(
      "base_currency cannot be changed once the organization has journal entries",
    );
  });

  test("allows saving the settings with the same base_currency once the organization has a journal entry", async () => {
    const settings = await accountingSettingsRow(db, organizationId);
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    await createJournalEntry(db, organizationId, new Date("2026-01-15"));

    const [updated] = await db
      .update(accountingSettings)
      .set({ baseCurrency: "CHF" })
      .where(eq(accountingSettings.id, settings.id))
      .returning();

    expect(updated?.baseCurrency).toBe("CHF");
  });
});
