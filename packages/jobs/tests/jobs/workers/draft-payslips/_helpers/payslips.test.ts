import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { and, asc, eq } from "drizzle-orm";
import { tryCatch } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import {
  BatchStatus,
  ContributionPayer,
  DbSchema,
  OrganizationContribution,
  PayslipAdminContributionPayer,
  PayslipContributionPayer,
  PayslipStatus,
  StatutoryContribution,
} from "@usenullish/nullish-schema/db";
import {
  createBatch,
  createEmployee,
  createEmployeeBankRelation,
  createEmployment,
  createOrganization,
  createPayslip,
  resetDb,
  seedUser,
  wageTypeIdByCode,
} from "../../../../_test-utils";
import {
  getBatch,
  insertPayslipLines,
  insertPayslipOrganizationContributions,
  insertPayslipStatutoryAdminCosts,
  insertPayslipStatutoryContributions,
  insertPayslips,
  upsertBatchExchangeRates,
} from "../../../../../src/jobs/workers/draft-payslips/_helpers/payslips";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const lines = DbSchema.Payroll.Payslips.PayslipLinesSchema;
const statutoryContributions = DbSchema.Payroll.Payslips.PayslipStatutoryContributionsSchema;
const statutoryContributionRates =
  DbSchema.Payroll.StatutoryContributionRates.StatutoryContributionRatesSchema;
const statutoryAdminCosts = DbSchema.Payroll.Payslips.PayslipStatutoryAdminCostsSchema;
const organizationContributions = DbSchema.Payroll.Payslips.PayslipOrganizationContributionsSchema;
const organizationContributionRates =
  DbSchema.Payroll.OrganizationContributionRates.OrganizationContributionRatesSchema;
const statutoryAdminCostRates =
  DbSchema.Payroll.StatutoryAdminCostRates.StatutoryAdminCostRatesSchema;

type BatchRate = { currency: string; exchangeRate: number };

describe("payslips helpers", () => {
  let organizationId: string;
  let batchId: string;
  let employeeId: string;
  let employmentId: string;
  let positionId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
  });

  afterAll(async () => {
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    batchId = await createBatch({ db, organizationId });
    employeeId = await createEmployee({ db, organizationId });
    ({ employmentId, positionId } = await createEmployment({
      db,
      organizationId,
      employeeId,
      startOn: new Date("2025-01-01"),
    }));
  });

  const payslipValues = (
    overrides: Partial<Parameters<typeof insertPayslips>[0]["values"][0]> = {},
  ) => ({
    organizationId,
    batchId,
    employmentId,
    positionId,
    bankRelationId: null,
    startOn: new Date("2026-03-01"),
    endOn: new Date("2026-03-31"),
    currency: "CHF",
    exchangeRate: 1,
    ...overrides,
  });

  const linesOfPayslip = (payslipId: string) =>
    db.select().from(lines).where(eq(lines.payslipId, payslipId)).orderBy(asc(lines.unitPrice));

  describe("getBatch", () => {
    test("returns the batch", async () => {
      const batch = await db.transaction((tx) => getBatch({ tx, id: batchId }));

      expect(batch).toMatchObject({
        id: batchId,
        organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        status: BatchStatus.DRAFT,
      });
    });

    test("returns the batch, locked", async () => {
      const batch = await db.transaction((tx) =>
        getBatch({ tx, id: batchId, lock: "no key update" }),
      );

      expect(batch.id).toBe(batchId);
    });

    test("returns an issued batch", async () => {
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

      const batch = await db.transaction((tx) => getBatch({ tx, id: batchId }));

      expect(batch.status).toBe(BatchStatus.ISSUED);
    });

    test("returns the given batch among others", async () => {
      const aprilId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const batch = await db.transaction((tx) => getBatch({ tx, id: aprilId }));

      expect(batch.id).toBe(aprilId);
      expect(batch.startOn).toEqual(new Date("2026-04-01"));
      expect(batch.endOn).toEqual(new Date("2026-04-30"));
    });

    test("rejects when the batch does not exist", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) => getBatch({ tx, id: crypto.randomUUID() })),
      );

      expect(result.status).toBe("error");
    });
  });

  describe("upsertBatchExchangeRates", () => {
    const upsert = (...rates: [BatchRate, ...BatchRate[]]) => {
      const [first, ...rest] = rates;
      const toValues = (rate: BatchRate) => ({ organizationId, batchId, ...rate });

      return db.transaction((tx) =>
        upsertBatchExchangeRates({ tx, values: [toValues(first), ...rest.map(toValues)] }),
      );
    };

    const ratesOfBatch = () =>
      db
        .select({
          currency: batchExchangeRates.currency,
          exchangeRate: batchExchangeRates.exchangeRate,
        })
        .from(batchExchangeRates)
        .where(eq(batchExchangeRates.batchId, batchId))
        .orderBy(asc(batchExchangeRates.currency));

    const eur = { currency: "EUR", exchangeRate: 0.93 };
    const usd = { currency: "USD", exchangeRate: 0.8 };

    const addEuroPayslip = () =>
      db.transaction((tx) => insertPayslips({ tx, values: [payslipValues(eur)] }));

    test("inserts the rates", async () => {
      await upsert(eur, usd);

      expect(await ratesOfBatch()).toEqual([eur, usd]);
    });

    test("replaces the rate of a currency and keeps the others", async () => {
      await upsert(eur, usd);

      await upsert({ ...eur, exchangeRate: 0.96 });

      expect(await ratesOfBatch()).toEqual([{ ...eur, exchangeRate: 0.96 }, usd]);
    });

    test("accepts the same rate once the batch has payslips", async () => {
      await upsert(eur);
      await addEuroPayslip();

      await upsert(eur, usd);

      expect(await ratesOfBatch()).toEqual([eur, usd]);
    });

    test("rejects another rate once the batch has payslips", async () => {
      await upsert(eur);
      await addEuroPayslip();

      const result = await tryCatch(() => upsert({ ...eur, exchangeRate: 0.96 }));

      expect(result.status).toBe("error");
      expect(await ratesOfBatch()).toEqual([eur]);
    });
  });

  describe("insertPayslips", () => {
    test("inserts a draft and returns it", async () => {
      const [payslip, ...rest] = await db.transaction((tx) =>
        insertPayslips({ tx, values: [payslipValues()] }),
      );

      expect(rest).toHaveLength(0);
      expect(payslip).toMatchObject({
        organizationId,
        batchId,
        employmentId,
        positionId,
        bankRelationId: null,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        status: PayslipStatus.DRAFT,
        currency: "CHF",
        exchangeRate: 1,
      });

      const rows = await db.select().from(payslips).where(eq(payslips.batchId, batchId));
      expect(rows.map(({ id }) => id)).toEqual([payslip?.id ?? ""]);
    });

    test("inserts several payslips at once", async () => {
      const second = await createEmployment({
        db,
        organizationId,
        employeeId: await createEmployee({ db, organizationId }),
      });

      const inserted = await db.transaction((tx) =>
        insertPayslips({
          tx,
          values: [
            payslipValues(),
            payslipValues({
              employmentId: second.employmentId,
              positionId: second.positionId,
            }),
          ],
        }),
      );

      expect(inserted.map(({ employmentId: id }) => id).toSorted()).toEqual(
        [employmentId, second.employmentId].toSorted(),
      );
    });

    test("inserts the bank account", async () => {
      const bankRelationId = await createEmployeeBankRelation({ db, organizationId, employeeId });

      const [payslip] = await db.transaction((tx) =>
        insertPayslips({ tx, values: [payslipValues({ bankRelationId })] }),
      );

      expect(payslip?.bankRelationId).toBe(bankRelationId);
    });

    test("inserts the dates of an entry during the month", async () => {
      const [payslip] = await db.transaction((tx) =>
        insertPayslips({ tx, values: [payslipValues({ startOn: new Date("2026-03-15") })] }),
      );

      expect(payslip?.startOn).toEqual(new Date("2026-03-15"));
      expect(payslip?.endOn).toEqual(new Date("2026-03-31"));
    });

    test("inserts a foreign currency and its rate", async () => {
      await db
        .insert(batchExchangeRates)
        .values({ organizationId, batchId, currency: "EUR", exchangeRate: 0.93 });

      const [payslip] = await db.transaction((tx) =>
        insertPayslips({ tx, values: [payslipValues({ currency: "EUR", exchangeRate: 0.93 })] }),
      );

      expect(payslip?.currency).toBe("EUR");
      expect(payslip?.exchangeRate).toBe(0.93);
    });

    test("inserts nothing when one of the payslips is rejected", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslips({
            tx,
            values: [payslipValues(), payslipValues({ endOn: new Date("2026-04-30") })],
          }),
        ),
      );

      expect(result.status).toBe("error");
      expect(await db.select().from(payslips).where(eq(payslips.batchId, batchId))).toHaveLength(0);
    });

    test("rejects a payslip into an issued batch", async () => {
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

      const result = await tryCatch(() =>
        db.transaction((tx) => insertPayslips({ tx, values: [payslipValues()] })),
      );

      expect(result.status).toBe("error");
    });

    test("rejects the base currency at another rate than one", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslips({ tx, values: [payslipValues({ exchangeRate: 0.93 })] }),
        ),
      );

      expect(result.status).toBe("error");
    });
  });

  describe("insertPayslipLines", () => {
    let payslipId: string;
    let monthlySalaryId: string;

    beforeEach(async () => {
      payslipId = await createPayslip({ db, organizationId, batchId, employmentId, positionId });
      monthlySalaryId = await wageTypeIdByCode({ db, organizationId, code: "1000" });
    });

    const lineValues = ({
      id = payslipId,
      quantity = 1,
      unitPrice = 600_000n,
    }: { id?: string; quantity?: number; unitPrice?: bigint } = {}) => ({
      organizationId,
      payslipId: id,
      wageTypeId: monthlySalaryId,
      quantity,
      unitPrice,
    });

    test("inserts a line with its amount", async () => {
      await db.transaction((tx) =>
        insertPayslipLines({ tx, createdAt: new Date(), values: [lineValues()] }),
      );

      const rows = await linesOfPayslip(payslipId);
      expect(
        rows.map(({ wageTypeId, quantity, unitPrice, amount }) => ({
          wageTypeId,
          quantity,
          unitPrice,
          amount,
        })),
      ).toEqual([
        { wageTypeId: monthlySalaryId, quantity: 1, unitPrice: 600_000n, amount: 600_000n },
      ]);
    });

    test("inserts several lines at once", async () => {
      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt: new Date(),
          values: [
            lineValues({ unitPrice: 320_000n }),
            lineValues({ quantity: 2, unitPrice: 21_500n }),
          ],
        }),
      );

      const rows = await linesOfPayslip(payslipId);
      expect(rows.map(({ amount }) => amount)).toEqual([43_000n, 320_000n]);
    });

    test("creates the lines one millisecond apart in their order", async () => {
      const createdAt = new Date("2026-03-31T10:00:00.000Z");

      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt,
          values: [lineValues({ unitPrice: 320_000n }), lineValues({ unitPrice: 21_500n })],
        }),
      );

      const rows = await db
        .select()
        .from(lines)
        .where(eq(lines.payslipId, payslipId))
        .orderBy(asc(lines.createdAt));
      expect(rows.map(({ unitPrice, createdAt }) => ({ unitPrice, createdAt }))).toEqual([
        { unitPrice: 320_000n, createdAt: new Date("2026-03-31T10:00:00.000Z") },
        { unitPrice: 21_500n, createdAt: new Date("2026-03-31T10:00:00.001Z") },
      ]);
    });

    test("computes the amount from the quantity and the unit price", async () => {
      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt: new Date(),
          values: [lineValues({ quantity: 8.5, unitPrice: 4_000n })],
        }),
      );

      const [line] = await linesOfPayslip(payslipId);
      expect(line?.amount).toBe(34_000n);
    });

    test("rounds the amount in the base currency to 5 Rappen", async () => {
      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt: new Date(),
          values: [lineValues({ unitPrice: 325_333n })],
        }),
      );

      const [line] = await linesOfPayslip(payslipId);
      expect(line?.unitPrice).toBe(325_333n);
      expect(line?.amount).toBe(325_335n);
    });

    test("rounds the amount in a foreign currency to the cent", async () => {
      const second = await createEmployment({
        db,
        organizationId,
        employeeId: await createEmployee({ db, organizationId }),
      });
      const euroPayslipId = await createPayslip({
        db,
        organizationId,
        batchId,
        employmentId: second.employmentId,
        positionId: second.positionId,
        currency: "EUR",
        exchangeRate: 0.93,
      });

      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt: new Date(),
          values: [lineValues({ id: euroPayslipId, quantity: 1.5, unitPrice: 100_003n })],
        }),
      );

      const [line] = await linesOfPayslip(euroPayslipId);
      expect(line?.amount).toBe(150_005n);
    });

    test("inserts the lines of several payslips at once", async () => {
      const second = await createEmployment({
        db,
        organizationId,
        employeeId: await createEmployee({ db, organizationId }),
      });
      const secondPayslipId = await createPayslip({
        db,
        organizationId,
        batchId,
        employmentId: second.employmentId,
        positionId: second.positionId,
      });

      await db.transaction((tx) =>
        insertPayslipLines({
          tx,
          createdAt: new Date(),
          values: [lineValues(), lineValues({ id: secondPayslipId, unitPrice: 700_000n })],
        }),
      );

      expect((await linesOfPayslip(payslipId)).map(({ amount }) => amount)).toEqual([600_000n]);
      expect((await linesOfPayslip(secondPayslipId)).map(({ amount }) => amount)).toEqual([
        700_000n,
      ]);
    });

    test("inserts nothing when one of the lines is rejected", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslipLines({
            tx,
            createdAt: new Date(),
            values: [lineValues(), lineValues({ id: crypto.randomUUID() })],
          }),
        ),
      );

      expect(result.status).toBe("error");
      expect(await linesOfPayslip(payslipId)).toHaveLength(0);
    });
  });

  describe("insertPayslipStatutoryContributions", () => {
    let payslipId: string;
    let rateId: string;

    beforeEach(async () => {
      payslipId = await createPayslip({ db, organizationId, batchId, employmentId, positionId });
      const [rate] = await db
        .select({ id: statutoryContributionRates.id })
        .from(statutoryContributionRates)
        .where(
          and(
            eq(statutoryContributionRates.contribution, StatutoryContribution.SOCIAL_SECURITY),
            eq(statutoryContributionRates.startOn, new Date("2025-01-01")),
          ),
        );
      rateId = rate?.id ?? "";
    });

    const contributionValues = ({
      id = payslipId,
      payer = PayslipContributionPayer.EMPLOYEE,
      base = 600_000n,
    }: { id?: string; payer?: PayslipContributionPayer; base?: bigint } = {}) => ({
      organizationId,
      payslipId: id,
      statutoryContributionRateId: rateId,
      payer,
      base,
    });

    const contributionsOfPayslip = (id: string) =>
      db
        .select()
        .from(statutoryContributions)
        .where(eq(statutoryContributions.payslipId, id))
        .orderBy(asc(statutoryContributions.payer));

    test("inserts a contribution with its amount", async () => {
      await db.transaction((tx) =>
        insertPayslipStatutoryContributions({
          tx,
          createdAt: new Date(),
          values: [contributionValues()],
        }),
      );

      const rows = await contributionsOfPayslip(payslipId);
      expect(
        rows.map(({ statutoryContributionRateId, payer, base, amount }) => ({
          statutoryContributionRateId,
          payer,
          base,
          amount,
        })),
      ).toEqual([
        {
          statutoryContributionRateId: rateId,
          payer: PayslipContributionPayer.EMPLOYEE,
          base: 600_000n,
          amount: 31_800n,
        },
      ]);
    });

    test("inserts the contributions of the employee and the employer at once", async () => {
      await db.transaction((tx) =>
        insertPayslipStatutoryContributions({
          tx,
          createdAt: new Date(),
          values: [
            contributionValues(),
            contributionValues({ payer: PayslipContributionPayer.EMPLOYER }),
          ],
        }),
      );

      const rows = await contributionsOfPayslip(payslipId);
      expect(rows.map(({ payer }) => payer)).toEqual([
        PayslipContributionPayer.EMPLOYEE,
        PayslipContributionPayer.EMPLOYER,
      ]);
    });

    test("rounds the amount in the base currency to 5 Rappen", async () => {
      await db.transaction((tx) =>
        insertPayslipStatutoryContributions({
          tx,
          createdAt: new Date(),
          values: [contributionValues({ base: 123_456n })],
        }),
      );

      const rows = await contributionsOfPayslip(payslipId);
      expect(rows.map(({ amount }) => amount)).toEqual([6_545n]);
    });

    test("inserts nothing when one of the contributions is rejected", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslipStatutoryContributions({
            tx,
            createdAt: new Date(),
            values: [contributionValues(), contributionValues({ id: crypto.randomUUID() })],
          }),
        ),
      );

      expect(result.status).toBe("error");
      expect(await contributionsOfPayslip(payslipId)).toHaveLength(0);
    });
  });

  describe("insertPayslipStatutoryAdminCosts", () => {
    let payslipId: string;
    let rateId: string;

    beforeEach(async () => {
      payslipId = await createPayslip({ db, organizationId, batchId, employmentId, positionId });
      const [rate] = await db
        .insert(statutoryAdminCostRates)
        .values({
          organizationId,
          contribution: StatutoryContribution.SOCIAL_SECURITY,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYER,
          rate: 2.55,
        })
        .returning();
      rateId = rate?.id ?? "";
    });

    const adminCostValues = ({ id = payslipId }: { id?: string } = {}) => ({
      organizationId,
      payslipId: id,
      statutoryAdminCostRateId: rateId,
      payer: PayslipAdminContributionPayer.EMPLOYER,
      base: 63_600n,
    });

    const adminCostsOfPayslip = (id: string) =>
      db.select().from(statutoryAdminCosts).where(eq(statutoryAdminCosts.payslipId, id));

    test("inserts an admin cost with its amount rounded to 5 Rappen", async () => {
      await db.transaction((tx) =>
        insertPayslipStatutoryAdminCosts({
          tx,
          createdAt: new Date(),
          values: [adminCostValues()],
        }),
      );

      const rows = await adminCostsOfPayslip(payslipId);
      expect(
        rows.map(({ statutoryAdminCostRateId, payer, base, amount }) => ({
          statutoryAdminCostRateId,
          payer,
          base,
          amount,
        })),
      ).toEqual([
        {
          statutoryAdminCostRateId: rateId,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 63_600n,
          amount: 1_620n,
        },
      ]);
    });

    test("inserts nothing when one of the admin costs is rejected", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslipStatutoryAdminCosts({
            tx,
            createdAt: new Date(),
            values: [adminCostValues(), adminCostValues({ id: crypto.randomUUID() })],
          }),
        ),
      );

      expect(result.status).toBe("error");
      expect(await adminCostsOfPayslip(payslipId)).toHaveLength(0);
    });
  });

  describe("insertPayslipOrganizationContributions", () => {
    let payslipId: string;
    let rateId: string;

    beforeEach(async () => {
      payslipId = await createPayslip({ db, organizationId, batchId, employmentId, positionId });
      const [rate] = await db
        .insert(organizationContributionRates)
        .values({
          organizationId,
          contribution: OrganizationContribution.FAMILY_ALLOWANCE,
          startOn: new Date("2026-01-01"),
          payer: ContributionPayer.EMPLOYER,
          rate: 1.2,
        })
        .returning();
      rateId = rate?.id ?? "";
    });

    const contributionValues = ({ id = payslipId }: { id?: string } = {}) => ({
      organizationId,
      payslipId: id,
      organizationContributionRateId: rateId,
      payer: PayslipContributionPayer.EMPLOYER,
      base: 600_000n,
    });

    const contributionsOfPayslip = (id: string) =>
      db
        .select()
        .from(organizationContributions)
        .where(eq(organizationContributions.payslipId, id));

    test("inserts a contribution with its amount", async () => {
      await db.transaction((tx) =>
        insertPayslipOrganizationContributions({
          tx,
          createdAt: new Date(),
          values: [contributionValues()],
        }),
      );

      const rows = await contributionsOfPayslip(payslipId);
      expect(
        rows.map(({ organizationContributionRateId, payer, base, amount }) => ({
          organizationContributionRateId,
          payer,
          base,
          amount,
        })),
      ).toEqual([
        {
          organizationContributionRateId: rateId,
          payer: PayslipContributionPayer.EMPLOYER,
          base: 600_000n,
          amount: 7_200n,
        },
      ]);
    });

    test("inserts nothing when one of the contributions is rejected", async () => {
      const result = await tryCatch(() =>
        db.transaction((tx) =>
          insertPayslipOrganizationContributions({
            tx,
            createdAt: new Date(),
            values: [contributionValues(), contributionValues({ id: crypto.randomUUID() })],
          }),
        ),
      );

      expect(result.status).toBe("error");
      expect(await contributionsOfPayslip(payslipId)).toHaveLength(0);
    });
  });
});
