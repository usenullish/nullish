import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchJournalEntryType } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createJournalEntry,
  createOrganization,
  createBatch,
  createBatchJournalEntry,
  createPeriod,
  batchJournalEntries,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("batch_journal_entries_batch_type_uidx", () => {
  let organizationId: string;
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
    journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));
  });

  test("accepts an issue and a payment of the same batch", async () => {
    const batchId = await createBatch(db, organizationId);
    const paymentEntryId = await createJournalEntry(db, organizationId, new Date("2026-02-01"));

    await createBatchJournalEntry(db, batchId, journalEntryId, BatchJournalEntryType.ISSUE);
    await createBatchJournalEntry(db, batchId, paymentEntryId, BatchJournalEntryType.PAYMENT);

    const rows = await db
      .select()
      .from(batchJournalEntries)
      .where(eq(batchJournalEntries.batchId, batchId));

    expect(rows).toHaveLength(2);
  });

  test("rejects a second issue of the same batch", async () => {
    const batchId = await createBatch(db, organizationId);
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-31"));

    await createBatchJournalEntry(db, batchId, journalEntryId);

    const error = await createBatchJournalEntry(db, batchId, otherEntryId).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("batch_journal_entries_batch_type_uidx");
  });

  test("rejects a second payment of the same batch", async () => {
    const batchId = await createBatch(db, organizationId);
    const otherEntryId = await createJournalEntry(db, organizationId, new Date("2026-02-01"));

    await createBatchJournalEntry(db, batchId, journalEntryId, BatchJournalEntryType.PAYMENT);

    const error = await createBatchJournalEntry(
      db,
      batchId,
      otherEntryId,
      BatchJournalEntryType.PAYMENT,
    ).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("batch_journal_entries_batch_type_uidx");
  });
});
