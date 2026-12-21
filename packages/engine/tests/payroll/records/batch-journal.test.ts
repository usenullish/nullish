import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { BatchJournalEntryType, DbSchema } from "@usenullish/nullish-schema/db";
import { DbCollectionBatchJournal } from "../../../src/payroll/records/batch-journal";
import { EngineError } from "../../../src/errors";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const LIST_QUERY = {
  pagination: { limit: 100, offset: 0 },
  sort: { field: "createdAt" as const, direction: "asc" as const },
};

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const journalEntries = DbSchema.Ledger.Journal.JournalEntriesSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchJournalEntries = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;

const seedJournalEntry = async (organizationId: string): Promise<string> => {
  await db.insert(periods).values({
    organizationId,
    startOn: new Date("2026-01-01"),
    endOn: new Date("2026-12-31"),
  });

  const [entry] = await db
    .insert(journalEntries)
    .values({ organizationId, validOn: new Date("2026-03-25"), reference: "TEST" })
    .returning();
  assertNonNullish(entry);
  return entry.id;
};

const seedLink = async (organizationId: string): Promise<string> => {
  const [batch] = await db
    .insert(batches)
    .values({
      organizationId,
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
    })
    .returning();
  assertNonNullish(batch);

  const [row] = await db
    .insert(batchJournalEntries)
    .values({
      organizationId,
      batchId: batch.id,
      journalEntryId: await seedJournalEntry(organizationId),
      type: BatchJournalEntryType.ISSUE,
    })
    .returning();
  assertNonNullish(row);
  return row.id;
};

describe("payroll/records/batch-journal", () => {
  let orgId: string;
  let otherOrgId: string;
  let linkId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    linkId = await seedLink(orgId);
    await seedLink(otherOrgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const store = (foreignKeyId: string) =>
    DbCollectionBatchJournal.create({ db, userId: TEST_USER_ID, foreignKeyId });

  describe("list", () => {
    test("returns only the batch journal entries of the organization", async () => {
      const result = await store(orgId).list(LIST_QUERY);

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data.map(({ id }) => id)).toEqual([linkId]);
    });

    test("returns nothing of an organization the user is not a member of", async () => {
      const result = await store(otherOrgId).list(LIST_QUERY);

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await store(orgId).insert({
        values: {
          organizationId: orgId,
          batchId: crypto.randomUUID(),
          journalEntryId: crypto.randomUUID(),
          type: BatchJournalEntryType.ISSUE,
        },
      });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });
});
