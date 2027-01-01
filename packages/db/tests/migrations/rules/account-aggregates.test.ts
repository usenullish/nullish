import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { and, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { AccountType, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  accountAggregates,
  causeMessage,
  createJournalEntry,
  createOrganization,
  createPeriod,
  leafAccountId,
  organizations,
  periods,
  postings,
  resetDb,
  seedUsers,
  TEST_USER_ID,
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

describe("refresh account aggregates", () => {
  let organizationId: string;
  let periodId: string;
  let nextPeriodId: string;
  let assetId: string;
  let expenseId: string;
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
    expenseId = await leafAccountId(db, organizationId, AccountType.EXPENSE);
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

  const postingOn = ({
    journalEntryId,
    accountId,
  }: {
    journalEntryId: string;
    accountId: string;
  }) => and(eq(postings.journalEntryId, journalEntryId), eq(postings.accountId, accountId));

  test("creates the aggregates of an account with its first posting", async () => {
    expect(await aggregatesOf({ accountId: assetId, periodId })).toHaveLength(0);

    await createSale({ amount: 10000n });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: incomeId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 10000n },
    ]);
  });

  test("adds the postings of another journal entry to the totals", async () => {
    await createSale({ amount: 10000n });
    await createSale({ amount: 2500n });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 12500n, totalCredit: 0n },
    ]);
  });

  test("adds up several postings of the same journal entry on one account", async () => {
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-03-15"));
    await db.insert(postings).values([
      { organizationId, journalEntryId, accountId: assetId, description: "a", debit: 700n, ...chf },
      { organizationId, journalEntryId, accountId: assetId, description: "b", debit: 500n, ...chf },
      {
        organizationId,
        journalEntryId,
        accountId: assetId,
        description: "c",
        credit: 200n,
        ...chf,
      },
      {
        organizationId,
        journalEntryId,
        accountId: incomeId,
        description: "d",
        credit: 1000n,
        ...chf,
      },
    ]);

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 1200n, totalCredit: 200n },
    ]);
  });

  test("keeps the periods apart", async () => {
    await createSale({ amount: 10000n });
    await createSale({ amount: 300n, validOn: new Date("2027-02-01") });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: assetId, periodId: nextPeriodId })).toEqual([
      { totalDebit: 300n, totalCredit: 0n },
    ]);
  });

  test("converts each posting to the base currency and rounds it", async () => {
    const eur = { currency: "EUR", exchangeRate: 0.5 };
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-03-15"));
    await db.insert(postings).values([
      { organizationId, journalEntryId, accountId: assetId, description: "a", debit: 3n, ...eur },
      { organizationId, journalEntryId, accountId: assetId, description: "b", debit: 3n, ...eur },
      { organizationId, journalEntryId, accountId: incomeId, description: "c", credit: 4n, ...chf },
    ]);

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 4n, totalCredit: 0n },
    ]);
  });

  test("converts a currency with other decimals than the base currency", async () => {
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-03-15"));
    await db.insert(postings).values([
      {
        organizationId,
        journalEntryId,
        accountId: assetId,
        description: "debit",
        debit: 10000n,
        currency: "JPY",
        exchangeRate: 0.0055,
      },
      {
        organizationId,
        journalEntryId,
        accountId: incomeId,
        description: "credit",
        credit: 5500n,
        ...chf,
      },
    ]);

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 5500n, totalCredit: 0n },
    ]);
  });

  test("follows the amount of an updated posting", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    await db.transaction(async (tx) => {
      await tx
        .update(postings)
        .set({ debit: 8000n })
        .where(postingOn({ journalEntryId, accountId: assetId }));
      await tx
        .update(postings)
        .set({ credit: 8000n })
        .where(postingOn({ journalEntryId, accountId: incomeId }));
    });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 8000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: incomeId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 8000n },
    ]);
  });

  test("moves the amount of a posting to its new account", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    await db
      .update(postings)
      .set({ accountId: expenseId })
      .where(postingOn({ journalEntryId, accountId: assetId }));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: expenseId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
  });

  test("keeps the totals when only the description of a posting changes", async () => {
    const journalEntryId = await createSale({ amount: 10000n });

    await db
      .update(postings)
      .set({ description: "renamed" })
      .where(postingOn({ journalEntryId, accountId: assetId }));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
  });

  test("subtracts the deleted postings", async () => {
    await createSale({ amount: 10000n });
    const journalEntryId = await createSale({ amount: 2500n });

    await db.delete(postings).where(eq(postings.journalEntryId, journalEntryId));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
    expect(await aggregatesOf({ accountId: incomeId, periodId })).toEqual([
      { totalDebit: 0n, totalCredit: 10000n },
    ]);
  });

  test("updates the aggregates when a member adds postings", async () => {
    const journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-03-15"));

    await db.transaction(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
      await tx.execute(sql`SELECT auth.set_current_user_id(${TEST_USER_ID})`);
      await tx.insert(postings).values([
        {
          organizationId,
          journalEntryId,
          accountId: assetId,
          description: "debit",
          debit: 900n,
          ...chf,
        },
        {
          organizationId,
          journalEntryId,
          accountId: incomeId,
          description: "credit",
          credit: 900n,
          ...chf,
        },
      ]);
    });

    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 900n, totalCredit: 0n },
    ]);
  });

  test("rejects deleting a period with postings", async () => {
    await createSale({ amount: 10000n });

    const error = await db
      .delete(periods)
      .where(eq(periods.id, periodId))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("has journal entries and cannot be deleted");
    expect(await aggregatesOf({ accountId: assetId, periodId })).toEqual([
      { totalDebit: 10000n, totalCredit: 0n },
    ]);
  });

  test("lets an organization with postings be deleted", async () => {
    await createSale({ amount: 10000n });

    await db
      .update(organizations)
      .set({ deletedAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) })
      .where(eq(organizations.id, organizationId));
    await db.delete(organizations).where(eq(organizations.id, organizationId));

    expect(await aggregatesOf({ accountId: assetId, periodId })).toHaveLength(0);
  });
});
