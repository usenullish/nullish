import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import { AccountType, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import {
  accountAggregates,
  createJournalEntry,
  createOrganization,
  createPeriod,
  leafAccountId,
  postings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const chf = { currency: "CHF", exchangeRate: EXCHANGE_RATE_ONE };
const eur = { currency: "EUR", exchangeRate: 0.5 };
const jpy = { currency: "JPY", exchangeRate: 0.0055 };

const runSeed = async (): Promise<void> => {
  const [seedPath] = await Array.fromAsync(
    new Bun.Glob("*_seed_account_aggregates/migration.sql").scan({
      cwd: new URL("../../../migrations/", import.meta.url).pathname,
      absolute: true,
    }),
  );
  assertNonNullish(seedPath);

  const seed = await Bun.file(seedPath).text();

  await db.execute(sql.raw(seed));
};

const aggregatesOf = (organizationId: string) =>
  db
    .select({
      accountId: accountAggregates.accountId,
      periodId: accountAggregates.periodId,
      totalDebit: accountAggregates.totalDebit,
      totalCredit: accountAggregates.totalCredit,
    })
    .from(accountAggregates)
    .where(eq(accountAggregates.organizationId, organizationId))
    .orderBy(accountAggregates.accountId, accountAggregates.periodId);

const createBookedOrganization = async () => {
  const organizationId = await createOrganization(db);
  const periodId = await createPeriod(db, organizationId, {
    startOn: new Date("2026-01-01"),
    endOn: new Date("2026-12-31"),
  });
  const nextPeriodId = await createPeriod(db, organizationId, {
    startOn: new Date("2027-01-01"),
    endOn: new Date("2027-12-31"),
  });
  const assetId = await leafAccountId(db, organizationId, AccountType.ASSET);
  const incomeId = await leafAccountId(db, organizationId, AccountType.INCOME);

  const firstEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-01"));
  await db.insert(postings).values([
    {
      organizationId,
      journalEntryId: firstEntryId,
      accountId: assetId,
      description: "a",
      debit: 3n,
      ...eur,
    },
    {
      organizationId,
      journalEntryId: firstEntryId,
      accountId: assetId,
      description: "b",
      debit: 3n,
      ...eur,
    },
    {
      organizationId,
      journalEntryId: firstEntryId,
      accountId: incomeId,
      description: "c",
      credit: 4n,
      ...chf,
    },
  ]);

  const secondEntryId = await createJournalEntry(db, organizationId, new Date("2026-12-31"));
  await db.insert(postings).values([
    {
      organizationId,
      journalEntryId: secondEntryId,
      accountId: assetId,
      description: "a",
      debit: 10000n,
      ...jpy,
    },
    {
      organizationId,
      journalEntryId: secondEntryId,
      accountId: incomeId,
      description: "b",
      credit: 5500n,
      ...chf,
    },
  ]);

  const nextEntryId = await createJournalEntry(db, organizationId, new Date("2027-01-01"));
  await db.insert(postings).values([
    {
      organizationId,
      journalEntryId: nextEntryId,
      accountId: incomeId,
      description: "a",
      debit: 700n,
      ...chf,
    },
    {
      organizationId,
      journalEntryId: nextEntryId,
      accountId: assetId,
      description: "b",
      credit: 700n,
      ...chf,
    },
  ]);

  return { organizationId, periodId, nextPeriodId, assetId, incomeId };
};

describe("seed account aggregates", () => {
  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  test("sums the existing postings per account and period in the base currency", async () => {
    const { organizationId, periodId, nextPeriodId, assetId, incomeId } =
      await createBookedOrganization();
    await db.delete(accountAggregates);

    await runSeed();

    const rows = await aggregatesOf(organizationId);
    expect(rows).toHaveLength(4);
    expect(rows).toContainEqual({
      accountId: assetId,
      periodId,
      totalDebit: 5504n,
      totalCredit: 0n,
    });
    expect(rows).toContainEqual({
      accountId: incomeId,
      periodId,
      totalDebit: 0n,
      totalCredit: 5504n,
    });
    expect(rows).toContainEqual({
      accountId: assetId,
      periodId: nextPeriodId,
      totalDebit: 0n,
      totalCredit: 700n,
    });
    expect(rows).toContainEqual({
      accountId: incomeId,
      periodId: nextPeriodId,
      totalDebit: 700n,
      totalCredit: 0n,
    });
  });

  test("gives every organization the same aggregates as the triggers", async () => {
    const { organizationId } = await createBookedOrganization();
    const { organizationId: otherOrganizationId } = await createBookedOrganization();
    const aggregates = await aggregatesOf(organizationId);
    const otherAggregates = await aggregatesOf(otherOrganizationId);
    await db.delete(accountAggregates);

    await runSeed();

    expect(await aggregatesOf(organizationId)).toEqual(aggregates);
    expect(await aggregatesOf(otherOrganizationId)).toEqual(otherAggregates);
  });

  test("gives no aggregates to an organization without postings", async () => {
    const organizationId = await createOrganization(db);

    await runSeed();

    expect(await aggregatesOf(organizationId)).toHaveLength(0);
  });
});
