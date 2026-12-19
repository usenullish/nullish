import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { DbCollectionBatchExchangeRates } from "../../../src/payroll/records/batch-exchange-rates";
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

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;

const seedExchangeRate = async (organizationId: string) => {
  const [batch] = await db
    .insert(batches)
    .values({
      organizationId,
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
    })
    .returning();
  assertNonNullish(batch);

  await db
    .insert(batchExchangeRates)
    .values({ organizationId, batchId: batch.id, currency: "EUR", exchangeRate: 0.93 });
};

describe("payroll/records/batch-exchange-rates", () => {
  let orgId: string;
  let otherOrgId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    orgId = await createOrganization(db, TEST_USER_ID);
    otherOrgId = await createOrganization(db, TEST_OTHER_USER_ID);

    await seedExchangeRate(orgId);
    await seedExchangeRate(otherOrgId);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  const list = (foreignKeyId: string) =>
    DbCollectionBatchExchangeRates.create({ db, userId: TEST_USER_ID, foreignKeyId }).list({
      pagination: { limit: 100, offset: 0 },
      sort: { field: "createdAt", direction: "asc" },
    });

  describe("list", () => {
    test("returns the exchange rates of the organization", async () => {
      const result = await list(orgId);

      if (result.status === "error") {
        throw result.err;
      }

      expect(result.result.data).toEqual([
        expect.objectContaining({ organizationId: orgId, currency: "EUR", exchangeRate: 0.93 }),
      ]);
    });

    test("returns nothing of an organization the user is not a member of", async () => {
      const result = await list(otherOrgId);

      expect(result).toEqual({ status: "success", result: { data: [] } });
    });
  });

  describe("insert", () => {
    test("is not supported", async () => {
      const result = await DbCollectionBatchExchangeRates.create({
        db,
        userId: TEST_USER_ID,
        foreignKeyId: orgId,
      }).insert({ values: { batchId: crypto.randomUUID(), currency: "EUR", exchangeRate: 0.93 } });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });
  });
});
