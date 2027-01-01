import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  causeMessage,
  createJournalEntry,
  createOrganization,
  createPeriod,
  journalEntries,
  organizations,
  periods,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_period_no_journal_entries", () => {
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
    periodId = await createPeriod(db, organizationId, {
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
  });

  const deletePeriod = () => db.delete(periods).where(eq(periods.id, periodId)).returning();

  test("rejects deleting a period with journal entries", async () => {
    await createJournalEntry(db, organizationId, new Date("2026-03-15"));

    const error = await deletePeriod().catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has journal entries and cannot be deleted");
  });

  test("rejects deleting a period with a journal entry on its first or last day", async () => {
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-01"));

    const firstDayError = await deletePeriod().catch((e: unknown) => e);

    await db
      .update(journalEntries)
      .set({ validOn: new Date("2026-12-31") })
      .where(eq(journalEntries.id, journalEntryId));

    const lastDayError = await deletePeriod().catch((e: unknown) => e);

    expect(causeMessage(firstDayError)).toContain("has journal entries and cannot be deleted");
    expect(causeMessage(lastDayError)).toContain("has journal entries and cannot be deleted");
  });

  test("allows deleting a period without journal entries", async () => {
    expect(await deletePeriod()).toHaveLength(1);
  });

  test("allows deleting a period when only another one has journal entries", async () => {
    await createPeriod(db, organizationId, {
      startOn: new Date("2027-01-01"),
      endOn: new Date("2027-12-31"),
    });
    await createJournalEntry(db, organizationId, new Date("2027-01-01"));

    expect(await deletePeriod()).toHaveLength(1);
  });

  test("allows deleting a period when only another organization has journal entries", async () => {
    const otherOrganizationId = await createOrganization(db);
    await createPeriod(db, otherOrganizationId, { startOn: new Date("2026-01-01") });
    await createJournalEntry(db, otherOrganizationId, new Date("2026-03-15"));

    expect(await deletePeriod()).toHaveLength(1);
  });

  test("rejects deleting a period while another transaction adds a journal entry", async () => {
    const { promise: entryAdded, resolve: markEntryAdded } = Promise.withResolvers<void>();
    const { promise: entryReleased, resolve: releaseEntry } = Promise.withResolvers<void>();

    const addEntry = db.transaction(async (tx) => {
      await tx.insert(journalEntries).values({ organizationId, validOn: new Date("2026-03-15") });
      markEntryAdded();
      await entryReleased;
    });

    await entryAdded;

    const deletion = deletePeriod().catch((e: unknown) => e);

    const waitForDeletionBlocked = async (): Promise<void> => {
      const [row] = await db.execute<{ waiting: number }>(
        sql`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()`,
      );

      if ((row?.waiting ?? 0) > 0) {
        return;
      }

      await Bun.sleep(10);
      await waitForDeletionBlocked();
    };

    await waitForDeletionBlocked();
    releaseEntry();
    await addEntry;

    expect(causeMessage(await deletion)).toContain("has journal entries and cannot be deleted");
  });

  test("lets an organization with journal entries be deleted", async () => {
    await createJournalEntry(db, organizationId, new Date("2026-03-15"));

    await db
      .update(organizations)
      .set({ deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(organizations.id, organizationId));
    await db.delete(organizations).where(eq(organizations.id, organizationId));

    const rows = await db.select().from(periods).where(eq(periods.id, periodId));
    expect(rows).toHaveLength(0);
  });
});
