import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { BatchStatus, DbSchema } from "@usenullish/nullish-schema/db";
import { EngineError } from "@usenullish/nullish-engine";
import { JobsBatchDraftService } from "@usenullish/nullish-engine/payroll";
import { envDbUrl } from "@usenullish/nullish-env";
import { type StartedJobs, startJobs } from "../../src/start";
import type { TriggeredJobs } from "../../src/jobs.triggered";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createWage,
  resetDb,
  seedUser,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
  waitFor,
  wageTypeIdByCode,
} from "../_test-utils";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;
const accountingSettings = DbSchema.Core.Accounting.AccountingSettingsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("JobsBatchDraftService", () => {
  let jobs: TriggeredJobs;
  let closeJobs: StartedJobs["close"];
  let organizationId: string;
  let batchId: string;

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });
    await seedUser({ db, userId: TEST_OTHER_USER_ID });

    const started = await startJobs();

    if (started.status === "error") {
      throw started.err;
    }

    jobs = started.result.triggered;
    closeJobs = started.result.close;
  });

  afterAll(async () => {
    await closeJobs();
    await resetDb({ db });
    await client.close();
  });

  beforeEach(async () => {
    organizationId = await createOrganization({ db, withAddress: false });
    batchId = await createBatch({ db, organizationId });
  });

  const service = ({ id = batchId }: { id?: string } = {}) =>
    JobsBatchDraftService.create({ db, userId: TEST_USER_ID, batchId: id, jobs });

  const hireWithSalary = async ({
    currency = "CHF",
    startOn = new Date("2025-01-01"),
  }: { currency?: string; startOn?: Date } = {}) => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
      startOn,
      currency,
    });
    return employmentId;
  };

  const setBaseCurrency = (baseCurrency: string) =>
    db
      .update(accountingSettings)
      .set({ baseCurrency })
      .where(eq(accountingSettings.organizationId, organizationId));

  const payslipsOfBatch = (id: string = batchId) =>
    db.select().from(payslips).where(eq(payslips.batchId, id));

  const issueBatch = () =>
    db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

  const otherOrganizationBatchId = async () => {
    const otherOrganizationId = await createOrganization({
      db,
      withAddress: false,
      userId: TEST_OTHER_USER_ID,
    });
    return createBatch({ db, organizationId: otherOrganizationId });
  };

  describe("draft", () => {
    test("triggers the job drafting the payslips of the batch", async () => {
      await hireWithSalary();
      await hireWithSalary();

      const result = await service().draft({ exchangeRates: [] });

      expect(result.status).toBe("success");

      const rows = await waitFor(payslipsOfBatch, (current) => current.length === 2);

      expect(rows).toHaveLength(2);
    }, 15000);

    test("triggers the job for a batch without employments", async () => {
      const result = await service().draft({ exchangeRates: [] });

      if (result.status === "error" || result.result.status === "rejected") {
        expect(true).toBeFalse();
        return;
      }

      const { jobId } = result.result;

      const state = await waitFor(
        () => service().jobState({ jobId }),
        (current) => current.status === "success" && current.result.status === "completed",
      );

      expect(state.status).toBe("success");
      expect(await payslipsOfBatch()).toHaveLength(0);
    }, 15000);

    test("drafts the payslips in a foreign currency at the given rate", async () => {
      await hireWithSalary({ currency: "EUR" });

      const result = await service().draft({
        exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }],
      });

      expect(result.status).toBe("success");

      const [payslip] = await waitFor(payslipsOfBatch, (current) => current.length === 1);

      expect(payslip?.currency).toBe("EUR");
      expect(payslip?.exchangeRate).toBe(0.93);
    }, 15000);

    test("drafts the employments added since a previous draft", async () => {
      await hireWithSalary();

      const first = await service().draft({ exchangeRates: [] });
      expect(first.status).toBe("success");
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary();

      const second = await service().draft({ exchangeRates: [] });
      expect(second.status).toBe("success");

      const rows = await waitFor(payslipsOfBatch, (current) => current.length === 2);

      expect(rows).toHaveLength(2);
    }, 15000);

    test("requires no rate for wages in the base currency", async () => {
      await hireWithSalary();

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });
    });

    test("requires a rate for CHF when the base currency is EUR", async () => {
      await setBaseCurrency("EUR");
      await hireWithSalary();

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toEqual({
        status: "success",
        result: { status: "rejected", exchangeRates: ["CHF"] },
      });
    });

    test("requires a rate for CHF when the base currency and the wages are in EUR", async () => {
      await setBaseCurrency("EUR");
      await hireWithSalary({ currency: "EUR" });

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toEqual({
        status: "success",
        result: { status: "rejected", exchangeRates: ["CHF"] },
      });
    });

    test("queues with a rate for CHF when the base currency and the wages are in EUR", async () => {
      await setBaseCurrency("EUR");
      await hireWithSalary({ currency: "EUR" });

      const result = await service().draft({
        exchangeRates: [{ currency: "CHF", exchangeRate: 1.07 }],
      });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });

      const [payslip] = await waitFor(payslipsOfBatch, (current) => current.length === 1);

      expect(payslip).toMatchObject({ currency: "EUR", exchangeRate: 1 });
    }, 15000);

    test("requires no rate for the currency of wages outside the month", async () => {
      await hireWithSalary({ currency: "EUR", startOn: new Date("2026-04-01") });

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });
    });

    test("requires no rate for the wages of another organization", async () => {
      const otherOrganizationId = await createOrganization({ db, withAddress: false });
      const employeeId = await createEmployee({ db, organizationId: otherOrganizationId });
      const { employmentId } = await createEmployment({
        db,
        organizationId: otherOrganizationId,
        employeeId,
      });
      await createWage({
        db,
        organizationId: otherOrganizationId,
        employmentId,
        wageTypeId: await wageTypeIdByCode({
          db,
          organizationId: otherOrganizationId,
          code: "1000",
        }),
        currency: "EUR",
      });

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });
    });

    test("rejects without a rate for a foreign currency of the wages", async () => {
      await hireWithSalary({ currency: "EUR" });

      const result = await service().draft({ exchangeRates: [] });

      expect(result).toEqual({
        status: "success",
        result: { status: "rejected", exchangeRates: ["EUR"] },
      });
    });

    test("names every currency missing a rate", async () => {
      await hireWithSalary({ currency: "EUR" });
      await hireWithSalary({ currency: "USD" });

      const result = await service().draft({ exchangeRates: [] });

      if (result.status === "error" || result.result.status === "queued") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.result.exchangeRates.toSorted()).toEqual(["EUR", "USD"]);
    });

    test("rejects when the rate of one of the currencies is missing", async () => {
      await hireWithSalary({ currency: "EUR" });
      await hireWithSalary({ currency: "USD" });

      const result = await service().draft({
        exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }],
      });

      expect(result).toEqual({
        status: "success",
        result: { status: "rejected", exchangeRates: ["USD"] },
      });
    });

    test("triggers no job without a rate", async () => {
      await hireWithSalary({ currency: "EUR" });

      await service().draft({ exchangeRates: [] });
      await new Promise((resolve) => setTimeout(resolve, 500));

      expect(await payslipsOfBatch()).toHaveLength(0);
    });

    test("returns an EngineError for an issued batch", async () => {
      await issueBatch();

      const result = await service().draft({ exchangeRates: [] });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });

    test("returns an error Result for a batch of another organization", async () => {
      const result = await service({ id: await otherOrganizationBatchId() }).draft({
        exchangeRates: [],
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a batch that does not exist", async () => {
      const result = await service({ id: crypto.randomUUID() }).draft({ exchangeRates: [] });

      expect(result.status).toBe("error");
    });
  });

  describe("addMissing", () => {
    test("adds the payslips of the new employments with the rates of the batch", async () => {
      await hireWithSalary({ currency: "EUR" });

      const first = await service().draft({
        exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }],
      });
      expect(first).toMatchObject({ status: "success", result: { status: "queued" } });
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary({ currency: "EUR" });

      const result = await service().addMissing({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });

      const rows = await waitFor(payslipsOfBatch, (current) => current.length === 2);

      expect(rows.map(({ currency, exchangeRate }) => ({ currency, exchangeRate }))).toEqual([
        { currency: "EUR", exchangeRate: 0.93 },
        { currency: "EUR", exchangeRate: 0.93 },
      ]);
    }, 15000);

    test("keeps the rate of the batch over a given rate for the same currency", async () => {
      await hireWithSalary({ currency: "EUR" });

      await service().draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary({ currency: "EUR" });

      await service().addMissing({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.95 }] });

      const rows = await waitFor(payslipsOfBatch, (current) => current.length === 2);

      expect(rows.every(({ exchangeRate }) => exchangeRate === 0.93)).toBeTrue();
    }, 15000);

    test("requires no rate for a currency already in the batch", async () => {
      await hireWithSalary({ currency: "EUR" });

      await service().draft({ exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }] });
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary();

      const result = await service().addMissing({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });
    }, 15000);

    test("reuses the rate for CHF of the batch when the base currency is EUR", async () => {
      await setBaseCurrency("EUR");
      await hireWithSalary({ currency: "EUR" });
      await service().draft({ exchangeRates: [{ currency: "CHF", exchangeRate: 1.07 }] });
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary({ currency: "EUR" });

      const result = await service().addMissing({ exchangeRates: [] });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });
    }, 15000);

    test("rejects without a rate for a currency new to the batch", async () => {
      await hireWithSalary();

      await service().draft({ exchangeRates: [] });
      await waitFor(payslipsOfBatch, (current) => current.length === 1);

      await hireWithSalary({ currency: "USD" });

      const result = await service().addMissing({ exchangeRates: [] });

      expect(result).toEqual({
        status: "success",
        result: { status: "rejected", exchangeRates: ["USD"] },
      });
    }, 15000);

    test("queues with the given rate of a currency new to the batch", async () => {
      await hireWithSalary({ currency: "USD" });

      const result = await service().addMissing({
        exchangeRates: [{ currency: "USD", exchangeRate: 0.88 }],
      });

      expect(result).toMatchObject({ status: "success", result: { status: "queued" } });

      const [payslip] = await waitFor(payslipsOfBatch, (current) => current.length === 1);

      expect(payslip?.exchangeRate).toBe(0.88);
    }, 15000);

    test("returns an EngineError for an issued batch", async () => {
      await issueBatch();

      const result = await service().addMissing({ exchangeRates: [] });

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });

    test("returns an error Result for a batch of another organization", async () => {
      const result = await service({ id: await otherOrganizationBatchId() }).addMissing({
        exchangeRates: [],
      });

      expect(result.status).toBe("error");
    });
  });

  describe("jobState", () => {
    test("returns the state of the job of the batch", async () => {
      await hireWithSalary();

      const started = await service().draft({ exchangeRates: [] });

      if (started.status === "error" || started.result.status === "rejected") {
        expect(true).toBeFalse();
        return;
      }

      const { jobId } = started.result;

      const state = await waitFor(
        () => service().jobState({ jobId }),
        (result) => result.status === "success" && result.result.status === "completed",
      );

      expect(state).toEqual({
        status: "success",
        result: { status: "completed", result: null },
      });
    }, 15000);

    test("returns an error Result for the job state of a batch of another organization", async () => {
      const result = await service({ id: await otherOrganizationBatchId() }).jobState({
        jobId: crypto.randomUUID(),
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for the job of another batch of the organization", async () => {
      const started = await service().draft({ exchangeRates: [] });

      if (started.status === "error" || started.result.status === "rejected") {
        expect(true).toBeFalse();
        return;
      }

      const aprilId = await createBatch({
        db,
        organizationId,
        startOn: new Date("2026-04-01"),
        endOn: new Date("2026-04-30"),
      });

      const result = await service({ id: aprilId }).jobState({ jobId: started.result.jobId });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a job that does not exist", async () => {
      const result = await service().jobState({ jobId: crypto.randomUUID() });

      expect(result.status).toBe("error");
    });
  });
});
