import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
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

describe("check_postings_account", () => {
  let organizationId: string;
  let journalEntryId: string;
  let accountId: string;
  let incomeAccountId: string;
  let otherAccountId: string;

  const insertPostings = ({ accountId }: { accountId: string }) => {
    const common = {
      organizationId,
      journalEntryId,
      description: "Posting",
      currency: "CHF",
      exchangeRate: EXCHANGE_RATE_ONE,
    };

    return db.transaction((tx) =>
      tx
        .insert(postings)
        .values([
          { ...common, accountId, debit: 1000n },
          { ...common, accountId: incomeAccountId, credit: 1000n },
        ])
        .returning(),
    );
  };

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
    journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-15"));
    accountId = await leafAccountId(db, organizationId, AccountType.ASSET);
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);

    const otherOrganizationId = await createOrganization(db);
    otherAccountId = await leafAccountId(db, otherOrganizationId, AccountType.ASSET);
  });

  test("accepts accounts of the organization", async () => {
    const rows = await insertPostings({ accountId });

    expect(rows.map((row) => row.accountId)).toEqual([accountId, incomeAccountId]);
  });

  test("rejects an account of another organization", async () => {
    const error = await insertPostings({ accountId: otherAccountId }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of posting");
  });

  test("rejects changing the account to one of another organization", async () => {
    const [row] = await insertPostings({ accountId });
    assertNonNullish(row);

    const error = await db
      .update(postings)
      .set({ accountId: otherAccountId })
      .where(eq(postings.id, row.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of posting");
  });
});
