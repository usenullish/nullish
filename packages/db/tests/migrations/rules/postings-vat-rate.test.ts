import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { AccountType, EXCHANGE_RATE_ONE } from "@usenullish/nullish-schema/db";
import {
  causeMessage,
  createJournalEntry,
  createOrganization,
  createPeriod,
  createVatMethods,
  createVatRate,
  createVatSettings,
  leafAccountId,
  postings,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("check_postings_vat_rate", () => {
  let organizationId: string;
  let journalEntryId: string;
  let assetAccountId: string;
  let incomeAccountId: string;
  let vatRateId: string;
  let otherVatRateId: string;

  const insertPostings = ({ vatRateId }: { vatRateId: Nullable<string> }) => {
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
          { ...common, accountId: incomeAccountId, credit: 1000n, vatRateId },
          { ...common, accountId: assetAccountId, debit: 1000n },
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
    const periodId = await createPeriod(db, organizationId, { startOn: new Date("2026-01-01") });
    await createVatSettings(db, organizationId);
    await createVatMethods(db, organizationId, { periodId });
    journalEntryId = await createJournalEntry(db, organizationId, new Date("2026-01-15"));
    assetAccountId = await leafAccountId(db, organizationId, AccountType.ASSET);
    incomeAccountId = await leafAccountId(db, organizationId, AccountType.INCOME);
    vatRateId = await createVatRate(db, organizationId, { code: "TEST" });

    const otherOrganizationId = await createOrganization(db);
    otherVatRateId = await createVatRate(db, otherOrganizationId, { code: "TEST" });
  });

  test("accepts a VAT rate of the organization", async () => {
    const [row] = await insertPostings({ vatRateId });

    expect(row?.vatRateId).toBe(vatRateId);
  });

  test("accepts a posting without a VAT rate", async () => {
    const [row] = await insertPostings({ vatRateId: null });

    expect(row?.vatRateId).toBeNull();
  });

  test("rejects a VAT rate of another organization", async () => {
    const error = await insertPostings({ vatRateId: otherVatRateId }).catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of posting");
  });

  test("rejects changing the VAT rate to one of another organization", async () => {
    const [row] = await insertPostings({ vatRateId });
    assertNonNullish(row);

    const error = await db
      .update(postings)
      .set({ vatRateId: otherVatRateId })
      .where(eq(postings.id, row.id))
      .catch((e: unknown) => e);

    expect(causeMessage(error)).toContain("does not belong to the organization of posting");
  });
});
