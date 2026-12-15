import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchJournalEntryType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createBatch,
  createJournalEntry,
  createOrganization,
  createPeriod,
  batchJournalEntries,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_batch_journal_entries_organization", () => {
  let organizationId: string;
  let otherOrganizationId: string;
  let batchId: string;
  let journalEntryId: string;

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
    await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    batchId = await createBatch(db, organizationId);

    otherOrganizationId = await createOrganization(db);
    await createPeriod(db, otherOrganizationId, { startOn: new Date("2026-01-01") });
    journalEntryId = await createJournalEntry(db, otherOrganizationId, new Date("2026-01-15"));
  });

  test("rejects a link with another organization than its batch", async () => {
    const error = await db
      .insert(batchJournalEntries)
      .values({
        organizationId: otherOrganizationId,
        batchId,
        journalEntryId,
        type: BatchJournalEntryType.ISSUE,
      })
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("organization_id must match the parent payroll.batches");
  });
});
