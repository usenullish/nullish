import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { AccountType, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  accountAggregates,
  createJournalEntry,
  createOrganization,
  createPeriod,
  journalEntries,
  leafAccountId,
  postings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const chf = { currency: "CHF", exchangeRate: EXCHANGE_RATE_ONE };

const aggregatesOf = ({ accountId, periodId }: { accountId: string; periodId: string }) =>
  db
    .select({
      totalDebit: accountAggregates.totalDebit,
      totalCredit: accountAggregates.totalCredit,
    })
    .from(accountAggregates)
    .where(
      and(eq(accountAggregates.accountId, accountId), eq(accountAggregates.periodId, periodId)),
    );

describe("move account aggregates to another period", () => {
  let organizationId: string;
  let periodId: string;
  let nextPeriodId: string;
  let assetId: string;
  let incomeId: string;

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
    nextPeriodId = await createPeriod(db, organizationId, {
      startOn: new Date("2027-01-01"),
      endOn: new Date("2027-12-31"),
    });
    assetId = await leafAccountId(db, organizationId, AccountType.ASSET);
    incomeId = await leafAccountId(db, organizationId, AccountType.INCOME);
  });

  const createSale = async ({
    amount,
    validOn = new Date("2026-03-15"),
  }: {
    amount: bigint;
    validOn?: Date;
  }): Promise<string> => {
    const journalEntryId = await createJournalEntry(db, organizationId, validOn);
    await db.insert(postings).values([
      {
        organizationId,
        journalEntryId,
        accountId: assetId,
        description: "debit",
        debit: amount,
        ...chf,
      },
      {
        organizationId,
        journalEntryId,
        accountId: incomeId,
        description: "credit",
        credit: amount,
        ...chf,
      },
    ]);
    return journalEntryId;
  };

  test("moves the totals when the journal entry is dated in another period", async () => {
    const journalEntryId = await createSale({ amount: 10000n });
    await createSale({ amount: 2500n });

    await db
      .update(journalEntries)
      .set({ validOn: new Date("2027-02-01") })
      .where(eq(journalEntries.id, journalEntryId));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 2500n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: assetId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: incomeId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 0n, totalCredit: 10000n },
    ]);
  });

  test("keeps the totals when the new date is in the same period", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    await db
      .update(journalEntries)
      .set({ validOn: new Date("2026-11-30") })
      .where(eq(journalEntries.id, journalEntryId));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: assetId, periodId: nextPeriodId })).toHaveLength(0);
  });

  test("follows a new date and new amounts changed in the same transaction", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    await db.transaction(async (tx) => {
      await tx
        .update(journalEntries)
        .set({ validOn: new Date("2027-02-01") })
        .where(eq(journalEntries.id, journalEntryId));
      await tx
        .update(postings)
        .set({ debit: 8000n })
        .where(and(eq(postings.journalEntryId, journalEntryId), eq(postings.accountId, assetId)));
      await tx
        .update(postings)
        .set({ credit: 8000n })
        .where(and(eq(postings.journalEntryId, journalEntryId), eq(postings.accountId, incomeId)));
    });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: assetId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 8000n, totalCredit: 0n },
    ]);
  });

  test("follows a new date and new amounts changed by two transactions at once", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    const { promise: dateChanged, resolve: markDateChanged } = Promise.withResolvers<void>();
    const { promise: dateReleased, resolve: releaseDate } = Promise.withResolvers<void>();

    const changeDate = db.transaction(async (tx) => {
      await tx
        .update(journalEntries)
        .set({ validOn: new Date("2027-02-01") })
        .where(eq(journalEntries.id, journalEntryId));
      markDateChanged();
      await dateReleased;
    });

    await dateChanged;

    const changeAmounts = db.transaction(async (tx) => {
      await tx
        .update(postings)
        .set({ debit: 8000n })
        .where(and(eq(postings.journalEntryId, journalEntryId), eq(postings.accountId, assetId)));
      await tx
        .update(postings)
        .set({ credit: 8000n })
        .where(and(eq(postings.journalEntryId, journalEntryId), eq(postings.accountId, incomeId)));
    });

    const isWaiting = async (): Promise<boolean> => {
      const [row] = await db.execute<{ waiting: number }>(
        sql`SELECT count(*)::int AS waiting FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND datname = current_database()`,
      );
      return (row?.waiting ?? 0) > 0;
    };

    while (!(await isWaiting())) {
      await Bun.sleep(10);
    }

    releaseDate();
    await Promise.all([changeDate, changeAmounts]);

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: assetId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 8000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: incomeId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 0n, totalCredit: 8000n },
    ]);
  });
});
