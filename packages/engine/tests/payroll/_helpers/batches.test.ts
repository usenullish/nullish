import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, desc, eq } from "drizzle-orm";
import { assertNonNullish, type Nullable } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import {
  countBatches,
  hasDraftPayslips,
  findBatch,
  getBatch,
  issueBatch,
  listBatchExchangeRates,
  listBatches,
  listStatutoryRateCurrencies,
  listWageCurrencies,
} from "../../../src/payroll/_helpers/batches";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };

describe("payroll/_helpers/batches", () => {
  let organizationId: string;

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization(db, TEST_USER_ID);
  });

  const createEmployment = async ({ id = organizationId }: { id?: string } = {}) => {
    const [employee] = await db
      .insert(employees)
      .values({
        organizationId: id,
        lastName: "Muster",
        firstName: "Anne",
        legalSex: LegalSex.FEMALE,
        bornOn: new Date("1990-01-01"),
        nationality: "CH",
        civilStatus: CivilStatus.SINGLE,
        postalCode: "3000",
        city: "Bern",
        country: "CH",
        language: "de",
      })
      .returning();
    assertNonNullish(employee);

    return insertEmployment({
      db,
      organizationId: id,
      employeeId: employee.id,
      startOn: new Date("2024-01-01"),
      workingScheduleId: await workingScheduleIdOf(db, id),
    });
  };

  const createWage = async ({
    id = organizationId,
    employmentId,
    startOn = new Date("2024-01-01"),
    endOn = null,
    currency = "CHF",
  }: {
    id?: string;
    employmentId: string;
    startOn?: Date;
    endOn?: Nullable<Date>;
    currency?: string;
  }) => {
    const [wageType] = await db
      .select({ id: wageTypes.id })
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, id), eq(wageTypes.code, "1000")));
    assertNonNullish(wageType);

    await db.insert(wages).values({
      organizationId: id,
      employmentId,
      wageTypeId: wageType.id,
      startOn,
      endOn,
      quantity: 1,
      unitPrice: 600_000n,
      currency,
      recurrence: WageRecurrence.MONTHLY,
    });
  };

  const insertBatch = async ({
    id = organizationId,
    startOn = march.startOn,
    endOn = march.endOn,
  }: { id?: string; startOn?: Date; endOn?: Date } = {}) => {
    const [row] = await db
      .insert(batches)
      .values({ organizationId: id, startOn, endOn })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const insertPayslip = async ({
    batchId,
    startOn = march.startOn,
    endOn = march.endOn,
    currency = "CHF",
    exchangeRate = 1,
  }: {
    batchId: string;
    startOn?: Date;
    endOn?: Date;
    currency?: string;
    exchangeRate?: number;
  }) => {
    const employmentId = await createEmployment();

    const [position] = await db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    if (currency !== "CHF") {
      await db
        .insert(batchExchangeRates)
        .values({ organizationId, batchId, currency, exchangeRate })
        .onConflictDoNothing();
    }

    const [row] = await db
      .insert(payslips)
      .values({
        organizationId,
        batchId,
        employmentId,
        positionId: position.id,
        startOn,
        endOn,
        currency,
        exchangeRate,
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  describe("getBatch", () => {
    test("returns the batch", async () => {
      const batchId = await insertBatch();

      const batch = await db.transaction((tx) => getBatch({ tx, id: batchId }));

      expect(batch).toMatchObject({
        id: batchId,
        organizationId,
        status: BatchStatus.DRAFT,
        ...march,
      });
    });

    test("returns an issued batch", async () => {
      const batchId = await insertBatch();
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

      const batch = await db.transaction((tx) => getBatch({ tx, id: batchId }));

      expect(batch.status).toBe(BatchStatus.ISSUED);
    });

    test("returns the given batch among others", async () => {
      await insertBatch();
      const aprilId = await insertBatch({
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const batch = await db.transaction((tx) => getBatch({ tx, id: aprilId }));

      expect(batch.id).toBe(aprilId);
      expect(batch.startOn).toEqual(new Date("2026-04-01"));
    });

    test("throws for a missing batch", async () => {
      await expect(db.transaction((tx) => getBatch({ tx, id: TEST_MISSING_ID }))).rejects.toThrow();
    });
  });

  describe("findBatch", () => {
    test("returns the batch", async () => {
      const batchId = await insertBatch();

      const batch = await db.transaction((tx) => findBatch({ tx, id: batchId }));

      expect(batch).toMatchObject({
        id: batchId,
        organizationId,
        status: BatchStatus.DRAFT,
        ...march,
      });
    });

    test("returns the given batch among others", async () => {
      await insertBatch();
      const aprilId = await insertBatch({
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const batch = await db.transaction((tx) => findBatch({ tx, id: aprilId }));

      expect(batch?.id).toBe(aprilId);
    });

    test("resolves to undefined for a missing batch", async () => {
      const batch = await db.transaction((tx) => findBatch({ tx, id: TEST_MISSING_ID }));

      expect(batch).toBeUndefined();
    });
  });

  describe("listBatches", () => {
    const pagination = { limit: 100, offset: 0 };
    const byMonth = [desc(batches.startOn), desc(batches.id)];

    const list = (args: Omit<Parameters<typeof listBatches>[0], "tx" | "organizationId">) =>
      db.transaction((tx) => listBatches({ tx, organizationId, ...args }));

    const ids = (rows: Awaited<ReturnType<typeof listBatches>>): string[] =>
      rows.map(({ id }) => id);

    const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };

    test("returns nothing without batches", async () => {
      expect(await list({ filters: undefined, orderBy: byMonth, pagination })).toEqual([]);
    });

    test("returns the batches of the organization in the given order", async () => {
      const marchId = await insertBatch();
      const aprilId = await insertBatch(april);

      const rows = await list({ filters: undefined, orderBy: byMonth, pagination });

      expect(ids(rows)).toEqual([aprilId, marchId]);
    });

    test("skips the batches of another organization", async () => {
      const otherOrganizationId = await createOrganization(db, TEST_OTHER_USER_ID);
      await insertBatch({ id: otherOrganizationId });
      const marchId = await insertBatch();

      const rows = await list({ filters: undefined, orderBy: byMonth, pagination });

      expect(ids(rows)).toEqual([marchId]);
    });

    test("returns the draft and the issued batches without a status filter", async () => {
      const marchId = await insertBatch();
      const aprilId = await insertBatch(april);
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, marchId));

      const rows = await list({ filters: {}, orderBy: byMonth, pagination });

      expect(ids(rows)).toEqual([aprilId, marchId]);
    });

    test("filters the draft batches", async () => {
      const marchId = await insertBatch();
      const aprilId = await insertBatch(april);
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, marchId));

      const rows = await list({
        filters: { status: BatchStatus.DRAFT },
        orderBy: byMonth,
        pagination,
      });

      expect(ids(rows)).toEqual([aprilId]);
    });

    test("filters the issued batches", async () => {
      const marchId = await insertBatch();
      await insertBatch(april);
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, marchId));

      const rows = await list({
        filters: { status: BatchStatus.ISSUED },
        orderBy: byMonth,
        pagination,
      });

      expect(ids(rows)).toEqual([marchId]);
    });

    test("pages the batches", async () => {
      const marchId = await insertBatch();
      await insertBatch(april);

      const rows = await list({
        filters: undefined,
        orderBy: byMonth,
        pagination: { limit: 1, offset: 1 },
      });

      expect(ids(rows)).toEqual([marchId]);
    });
  });

  describe("countBatches", () => {
    test("counts the batches of the organization only", async () => {
      const otherOrganizationId = await createOrganization(db, TEST_OTHER_USER_ID);
      await insertBatch({ id: otherOrganizationId });
      await insertBatch();

      const total = await db.transaction((tx) =>
        countBatches({ tx, organizationId, filters: undefined }),
      );

      expect(total).toBe(1);
    });

    test("counts the batches matching the filters", async () => {
      const marchId = await insertBatch();
      await insertBatch({ startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") });
      await insertBatch({ startOn: new Date("2025-04-01"), endOn: new Date("2025-04-30") });
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, marchId));

      const total = await db.transaction((tx) =>
        countBatches({ tx, organizationId, filters: { status: BatchStatus.DRAFT, year: 2026 } }),
      );

      expect(total).toBe(1);
    });
  });

  describe("listWageCurrencies", () => {
    const list = ({ id = organizationId }: { id?: string } = {}) =>
      db.transaction((tx) => listWageCurrencies({ tx, organizationId: id, batch: march }));

    test("returns nothing without wages", async () => {
      expect(await list()).toEqual([]);
    });

    test("returns the currency of a wage of the month", async () => {
      await createWage({ employmentId: await createEmployment() });

      expect(await list()).toEqual(["CHF"]);
    });

    test("returns each currency once", async () => {
      await createWage({ employmentId: await createEmployment() });
      await createWage({ employmentId: await createEmployment() });
      await createWage({ employmentId: await createEmployment(), currency: "EUR" });
      await createWage({ employmentId: await createEmployment(), currency: "EUR" });

      expect((await list()).toSorted()).toEqual(["CHF", "EUR"]);
    });

    test("returns the currency of a wage ending on the first day of the month", async () => {
      await createWage({
        employmentId: await createEmployment(),
        endOn: new Date("2026-03-01"),
        currency: "EUR",
      });

      expect(await list()).toEqual(["EUR"]);
    });

    test("returns the currency of a wage starting on the last day of the month", async () => {
      await createWage({
        employmentId: await createEmployment(),
        startOn: new Date("2026-03-31"),
        currency: "EUR",
      });

      expect(await list()).toEqual(["EUR"]);
    });

    test("skips a wage ending before the month", async () => {
      await createWage({
        employmentId: await createEmployment(),
        endOn: new Date("2026-02-28"),
        currency: "EUR",
      });

      expect(await list()).toEqual([]);
    });

    test("skips a wage starting after the month", async () => {
      await createWage({
        employmentId: await createEmployment(),
        startOn: new Date("2026-04-01"),
        currency: "EUR",
      });

      expect(await list()).toEqual([]);
    });

    test("skips the wages of another organization", async () => {
      const otherOrganizationId = await createOrganization(db, TEST_OTHER_USER_ID);
      await createWage({
        id: otherOrganizationId,
        employmentId: await createEmployment({ id: otherOrganizationId }),
        currency: "EUR",
      });
      await createWage({ employmentId: await createEmployment() });

      expect(await list()).toEqual(["CHF"]);
    });
  });

  describe("listStatutoryRateCurrencies", () => {
    const list = (batch: { startOn: Date; endOn: Date }) =>
      db.transaction((tx) => listStatutoryRateCurrencies({ tx, batch }));

    test("returns the currency of the rates of the month once", async () => {
      expect(await list(march)).toEqual(["CHF"]);
    });

    test("skips the rates starting after the month", async () => {
      const batch = { startOn: new Date("1990-03-01"), endOn: new Date("1990-03-31") };

      expect(await list(batch)).toEqual([]);
    });
  });

  describe("listBatchExchangeRates", () => {
    const list = (batchId: string) =>
      db.transaction((tx) => listBatchExchangeRates({ tx, batchId }));

    const insertRate = (rate: { batchId: string; currency: string; exchangeRate: number }) =>
      db.insert(batchExchangeRates).values({ organizationId, ...rate });

    test("returns nothing for a batch without rates", async () => {
      const batchId = await insertBatch();
      await insertPayslip({ batchId });

      expect(await list(batchId)).toEqual([]);
    });

    test("returns the rates of the batch, with or without payslips in their currency", async () => {
      const batchId = await insertBatch();
      await insertPayslip({ batchId, currency: "EUR", exchangeRate: 0.93 });
      await insertRate({ batchId, currency: "USD", exchangeRate: 0.8 });

      const rates = await list(batchId);

      expect(rates.toSorted((a, b) => a.currency.localeCompare(b.currency))).toEqual([
        { currency: "EUR", exchangeRate: 0.93 },
        { currency: "USD", exchangeRate: 0.8 },
      ]);
    });

    test("skips the rates of another batch", async () => {
      const batchId = await insertBatch();
      const aprilId = await insertBatch({
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });
      await insertRate({ batchId: aprilId, currency: "USD", exchangeRate: 0.88 });

      expect(await list(batchId)).toEqual([]);
    });
  });

  describe("hasDraftPayslips", () => {
    const hasDrafts = (batchId: string) =>
      db.transaction((tx) => hasDraftPayslips({ tx, batchId }));

    const issuePayslip = (id: string) =>
      db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, id));

    test("returns false for a batch without payslips", async () => {
      expect(await hasDrafts(await insertBatch())).toBe(false);
    });

    test("returns true with a draft payslip next to an issued one", async () => {
      const batchId = await insertBatch();
      await insertPayslip({ batchId });
      await issuePayslip(await insertPayslip({ batchId }));

      expect(await hasDrafts(batchId)).toBe(true);
    });

    test("returns false with only issued payslips", async () => {
      const batchId = await insertBatch();
      await issuePayslip(await insertPayslip({ batchId }));

      expect(await hasDrafts(batchId)).toBe(false);
    });

    test("skips the payslips of another batch", async () => {
      const batchId = await insertBatch();
      const aprilId = await insertBatch({
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });
      await insertPayslip({
        batchId: aprilId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      expect(await hasDrafts(batchId)).toBe(false);
    });
  });

  describe("issueBatch", () => {
    const issue = (id: string) => db.transaction((tx) => issueBatch({ tx, id }));

    const insertIssuedPayslip = async (batchId: string) => {
      const payslipId = await insertPayslip({ batchId });
      await db
        .update(payslips)
        .set({ status: PayslipStatus.ISSUED })
        .where(eq(payslips.id, payslipId));
    };

    test("issues the batch", async () => {
      const batchId = await insertBatch();
      await insertIssuedPayslip(batchId);

      expect(await issue(batchId)).toMatchObject({ id: batchId, status: BatchStatus.ISSUED });

      const [row] = await db.select().from(batches).where(eq(batches.id, batchId));
      expect(row?.status).toBe(BatchStatus.ISSUED);
    });

    test("leaves the other batches as they are", async () => {
      const batchId = await insertBatch();
      const otherId = await insertBatch();

      await issue(batchId);

      const [other] = await db.select().from(batches).where(eq(batches.id, otherId));
      expect(other?.status).toBe(BatchStatus.DRAFT);
    });

    test("throws for a batch with a draft payslip", async () => {
      const batchId = await insertBatch();
      await insertIssuedPayslip(batchId);
      await insertPayslip({ batchId });

      expect(issue(batchId)).rejects.toThrow();
    });

    test("throws for a missing batch", async () => {
      expect(issue(TEST_MISSING_ID)).rejects.toThrow();
    });
  });
});
