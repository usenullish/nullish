import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, eq } from "drizzle-orm";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import type { Records } from "@usenullish/nullish-schema/records";
import {
  CivilStatus,
  PayslipContributionPayer,
  DbSchema,
  LegalSex,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import { loadBatchSummaries } from "../../../src/payroll/_helpers/batch-summaries";
import {
  createOrganization,
  insertEmployment,
  resetDb,
  seedUsers,
  TEST_USER_ID,
  workingScheduleIdOf,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

type Batch = Records["Payroll"]["Batches"]["Select"];

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;

const march = { startOn: new Date("2026-03-01"), endOn: new Date("2026-03-31") };
const april = { startOn: new Date("2026-04-01"), endOn: new Date("2026-04-30") };

const insertBatch = async ({
  organizationId,
  startOn = march.startOn,
  endOn = march.endOn,
}: {
  organizationId: string;
  startOn?: Date;
  endOn?: Date;
}): Promise<string> => {
  const [row] = await db.insert(batches).values({ organizationId, startOn, endOn }).returning();
  assertNonNullish(row);
  return row.id;
};

const createPayslip = async ({
  organizationId,
  batchId,
  startOn = march.startOn,
  endOn = march.endOn,
  currency = "CHF",
  exchangeRate = 1,
}: {
  organizationId: string;
  batchId: string;
  startOn?: Date;
  endOn?: Date;
  currency?: string;
  exchangeRate?: number;
}): Promise<string> => {
  const [employee] = await db
    .insert(employees)
    .values({
      organizationId,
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

  const employmentId = await insertEmployment({
    db,
    organizationId,
    employeeId: employee.id,
    startOn: new Date("2024-01-01"),
    workingScheduleId: await workingScheduleIdOf(db, organizationId),
  });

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

  const [payslip] = await db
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
  assertNonNullish(payslip);
  return payslip.id;
};

const createLine = async ({
  organizationId,
  payslipId,
  quantity = 1,
  unitPrice,
}: {
  organizationId: string;
  payslipId: string;
  quantity?: number;
  unitPrice: bigint;
}) => {
  const [wageType] = await db
    .select({ id: wageTypes.id })
    .from(wageTypes)
    .where(and(eq(wageTypes.organizationId, organizationId), eq(wageTypes.code, "1000")));
  assertNonNullish(wageType);

  await db.insert(lines).values({
    organizationId,
    payslipId,
    wageTypeId: wageType.id,
    quantity,
    unitPrice,
  });
};

const createEmployeeContribution = async ({
  organizationId,
  payslipId,
  base,
}: {
  organizationId: string;
  payslipId: string;
  base: bigint;
}) => {
  const [rate] = await db
    .select({ id: statutoryContributionRates.id })
    .from(statutoryContributionRates)
    .where(eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY));
  assertNonNullish(rate);

  await db.insert(statutoryContributions).values({
    organizationId,
    payslipId,
    statutoryContributionRateId: rate.id,
    payer: PayslipContributionPayer.EMPLOYEE,
    base,
  });
};

const issuePayslip = (payslipId: string) =>
  db.update(payslips).set({ status: PayslipStatus.ISSUED }).where(eq(payslips.id, payslipId));

const batchOf = async (id: string): Promise<Batch> => {
  const [row] = await db.select().from(batches).where(eq(batches.id, id));
  assertNonNullish(row);
  return row as Batch;
};

describe("payroll/_helpers/batch-summaries", () => {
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

  const load = (rows: [Batch, ...Batch[]]) =>
    db.transaction((tx) => loadBatchSummaries({ tx, organizationId, batches: rows }));

  describe("loadBatchSummaries", () => {
    test("returns the batch with no payslips and zero totals", async () => {
      const batchId = await insertBatch({ organizationId });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.batch.id).toBe(batchId);
      expect(summary?.payslips).toEqual({ count: 0, drafts: 0 });
      expect(summary?.totals).toEqual({ gross: 0n, toPay: 0n });
    });

    test("returns the base currency of the organization", async () => {
      const batchId = await insertBatch({ organizationId });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.baseCurrency).toBe("CHF");
    });

    test("counts the payslips and the drafts among them", async () => {
      const batchId = await insertBatch({ organizationId });
      await createPayslip({ organizationId, batchId });
      await createPayslip({ organizationId, batchId });
      await issuePayslip(await createPayslip({ organizationId, batchId }));

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.payslips).toEqual({ count: 3, drafts: 2 });
    });

    test("sums the lines of the payslips in the base currency", async () => {
      const batchId = await insertBatch({ organizationId });
      const payslipId = await createPayslip({ organizationId, batchId });
      await createLine({ organizationId, payslipId, unitPrice: 600_000n });
      await createLine({ organizationId, payslipId, quantity: 0.5, unitPrice: 100_000n });
      const otherPayslipId = await createPayslip({ organizationId, batchId });
      await createLine({ organizationId, payslipId: otherPayslipId, unitPrice: 400_000n });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.totals).toEqual({ gross: 1_050_000n, toPay: 1_050_000n });
    });

    test("subtracts the contributions paid by the employee from the amount to pay", async () => {
      const batchId = await insertBatch({ organizationId });
      const payslipId = await createPayslip({ organizationId, batchId });
      await createLine({ organizationId, payslipId, unitPrice: 700_000n });
      await createEmployeeContribution({ organizationId, payslipId, base: 700_000n });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.totals).toEqual({ gross: 700_000n, toPay: 662_900n });
    });

    test("sums the lines of issued payslips", async () => {
      const batchId = await insertBatch({ organizationId });
      const payslipId = await createPayslip({ organizationId, batchId });
      await createLine({ organizationId, payslipId, unitPrice: 600_000n });
      await issuePayslip(payslipId);

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.totals).toEqual({ gross: 600_000n, toPay: 600_000n });
    });

    test("converts the lines of a payslip in another currency with its exchange rate", async () => {
      const batchId = await insertBatch({ organizationId });
      const chfPayslipId = await createPayslip({ organizationId, batchId });
      await createLine({ organizationId, payslipId: chfPayslipId, unitPrice: 600_000n });
      const eurPayslipId = await createPayslip({
        organizationId,
        batchId,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      await createLine({ organizationId, payslipId: eurPayslipId, unitPrice: 500_000n });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.totals).toEqual({ gross: 1_065_000n, toPay: 1_065_000n });
    });

    test("rounds the converted amounts of a payslip to the smallest unit of the base currency", async () => {
      const batchId = await insertBatch({ organizationId });
      const payslipId = await createPayslip({
        organizationId,
        batchId,
        currency: "EUR",
        exchangeRate: 0.93,
      });
      await createLine({ organizationId, payslipId, unitPrice: 333_333n });

      const [summary] = await load([await batchOf(batchId)]);

      expect(summary?.totals).toEqual({ gross: 310_000n, toPay: 310_000n });
    });

    test("returns a summary per batch, in the given order, without mixing them", async () => {
      const marchId = await insertBatch({ organizationId });
      const aprilId = await insertBatch({ organizationId, ...april });
      const emptyId = await insertBatch({ organizationId, ...april });

      const marchPayslipId = await createPayslip({ organizationId, batchId: marchId });
      await createLine({ organizationId, payslipId: marchPayslipId, unitPrice: 600_000n });
      await issuePayslip(marchPayslipId);

      const aprilPayslipId = await createPayslip({ organizationId, batchId: aprilId, ...april });
      await createLine({ organizationId, payslipId: aprilPayslipId, unitPrice: 300_000n });
      await createPayslip({ organizationId, batchId: aprilId, ...april });

      const summaries = await load([
        await batchOf(emptyId),
        await batchOf(aprilId),
        await batchOf(marchId),
      ]);

      expect(summaries.map(({ batch: { id } }) => id)).toEqual([emptyId, aprilId, marchId]);
      expect(summaries.map(({ payslips }) => payslips)).toEqual([
        { count: 0, drafts: 0 },
        { count: 2, drafts: 2 },
        { count: 1, drafts: 0 },
      ]);
      expect(summaries.map(({ totals: { gross } }) => gross)).toEqual([0n, 300_000n, 600_000n]);
    });
  });
});
