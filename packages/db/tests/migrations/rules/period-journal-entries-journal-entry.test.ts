import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createJournalEntry,
  createOrganization,
  createPeriod,
  createPeriodJournalEntry,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_period_journal_entries_journal_entry", () => {
  let organizationId: string;
  let periodId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db);
    periodId = await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
  });

  test("accepts a journal entry of the organization", async () => {
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-15"));

    expect(await createPeriodJournalEntry(db, periodId, journalEntryId)).toBeDefined();
  });

  test("rejects a journal entry of another organization", async () => {
    const otherOrganizationId = await createOrganization(db);
    await createPeriod(db, otherOrganizationId, { startOn: new Date("2026-01-01") });
    const journalEntryId = await createJournalEntry(
      db,
      otherOrganizationId,
      new Date("2026-01-15"),
    );

    const error = await createPeriodJournalEntry(db, periodId, journalEntryId).catch(
      (e: unknown) => e,
    );

    expect(causeMessage(error)).toContain("does not belong to the organization of period");
  });
});
