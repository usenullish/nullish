import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { SQL as BunSQL } from "bun";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { envDbUrl } from "@usenullish/nullish-env";
import { assertNonNullish } from "@usenullish/nullish-common";
import {
  batches,
  batchExchangeRates,
  causeMessage,
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  payslips,
  positionOf,
  resetDb,
  seedUsers,
} from "../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("batch exchange rates", () => {
  let organizationId: string;
  let batchId: string;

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
    batchId = await createBatch(db, organizationId);
  });

  const addRate = async ({
    currency = "EUR",
    exchangeRate = 0.93,
    ...rest
  }: {
    organizationId?: string;
    batchId?: string;
    currency?: string;
    exchangeRate?: number;
  } = {}): Promise<string> => {
    const [row] = await db
      .insert(batchExchangeRates)
      .values({ organizationId, batchId, currency, exchangeRate, ...rest })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const addPayslip = async () =>
    createPayslip(
      db,
      organizationId,
      await createEmployment(db, organizationId, await createEmployee(db, organizationId)),
      { batchId },
    );

  const listRates = () =>
    db
      .select({
        currency: batchExchangeRates.currency,
        exchangeRate: batchExchangeRates.exchangeRate,
      })
      .from(batchExchangeRates)
      .where(eq(batchExchangeRates.batchId, batchId));

  const updateRate = (id: string) =>
    db.update(batchExchangeRates).set({ exchangeRate: 0.96 }).where(eq(batchExchangeRates.id, id));

  const deleteRate = (id: string) =>
    db.delete(batchExchangeRates).where(eq(batchExchangeRates.id, id));

  describe("batch_exchange_rates_batch_currency_uidx", () => {
    test("accepts a rate for each currency of a batch", async () => {
      await addRate({ currency: "EUR", exchangeRate: 0.93 });
      await addRate({ currency: "USD", exchangeRate: 0.8 });

      expect(await listRates()).toHaveLength(2);
    });

    test("accepts the same currency in another batch", async () => {
      await addRate();
      await addRate({ batchId: await createBatch(db, organizationId), exchangeRate: 0.96 });

      expect(await listRates()).toEqual([{ currency: "EUR", exchangeRate: 0.93 }]);
    });

    test("rejects a second rate for a currency of a batch", async () => {
      await addRate();

      const error = await addRate({ exchangeRate: 0.96 }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batch_exchange_rates_batch_currency_uidx");
    });
  });

  describe("batch_exchange_rates_exchange_rate_positive", () => {
    test.each([0, -0.93])("rejects an exchange rate of %p", async (exchangeRate) => {
      const error = await addRate({ exchangeRate }).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("batch_exchange_rates_exchange_rate_positive");
    });
  });

  describe("check_batch_exchange_rates_organization", () => {
    test("rejects a rate with another organization than its batch", async () => {
      const error = await addRate({ organizationId: await createOrganization(db) }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain(
        "organization_id must match the parent payroll.batches",
      );
    });
  });

  describe("check_payslips_same_exchange_rate_as_batch", () => {
    const insertPayslip = async ({
      currency,
      exchangeRate,
    }: {
      currency: string;
      exchangeRate: number;
    }) => {
      const employmentId = await createEmployment(
        db,
        organizationId,
        await createEmployee(db, organizationId),
      );

      return db
        .insert(payslips)
        .values({
          organizationId,
          batchId,
          employmentId,
          positionId: (await positionOf(db, employmentId)).id,
          startOn: new Date("2026-01-01"),
          endOn: new Date("2026-01-31"),
          currency,
          exchangeRate,
        })
        .returning();
    };

    test("accepts a payslip at the rate of its batch", async () => {
      await addRate();

      expect(await insertPayslip({ currency: "EUR", exchangeRate: 0.93 })).toHaveLength(1);
    });

    test("accepts a payslip in the base currency without a rate in its batch", async () => {
      expect(await insertPayslip({ currency: "CHF", exchangeRate: 1 })).toHaveLength(1);
    });

    test("rejects a payslip at another rate than its batch", async () => {
      await addRate();

      const error = await insertPayslip({ currency: "EUR", exchangeRate: 0.96 }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("must be the one of its batch for EUR");
    });

    test("rejects a payslip in a currency without a rate in its batch", async () => {
      await addRate();

      const error = await insertPayslip({ currency: "USD", exchangeRate: 0.93 }).catch(
        (e: unknown) => e,
      );

      expect(causeMessage(error)).toContain("must be the one of its batch for USD");
    });

    test("rejects changing the rate of a payslip", async () => {
      await addRate();
      const [payslip] = await insertPayslip({ currency: "EUR", exchangeRate: 0.93 });
      assertNonNullish(payslip);

      const error = await db
        .update(payslips)
        .set({ exchangeRate: 0.96 })
        .where(eq(payslips.id, payslip.id))
        .catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("must be the one of its batch for EUR");
    });
  });

  describe("check_batch_exchange_rates_no_payslip", () => {
    test("accepts changing a rate of a batch without payslips", async () => {
      await updateRate(await addRate());

      expect(await listRates()).toEqual([{ currency: "EUR", exchangeRate: 0.96 }]);
    });

    test("accepts deleting a rate of a batch without payslips", async () => {
      await deleteRate(await addRate());

      expect(await listRates()).toEqual([]);
    });

    test("accepts a rate for a new currency in a batch with payslips", async () => {
      await addPayslip();
      await addRate();

      expect(await listRates()).toHaveLength(1);
    });

    test("rejects changing a rate of a batch with payslips", async () => {
      const id = await addRate();
      await addPayslip();

      const error = await updateRate(id).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot change once its batch has payslips");
    });

    test("rejects deleting a rate of a batch with payslips", async () => {
      const id = await addRate();
      await addPayslip();

      const error = await deleteRate(id).catch((e: unknown) => e);

      expect(causeMessage(error)).toContain("cannot change once its batch has payslips");
    });

    test("deletes the rates with their batch", async () => {
      await addRate();
      await addPayslip();

      await db.delete(batches).where(eq(batches.id, batchId));

      expect(await listRates()).toEqual([]);
    });
  });
});
