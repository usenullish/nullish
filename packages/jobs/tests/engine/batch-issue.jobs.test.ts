import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { BatchStatus, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { EngineError } from "@usenullish/nullish-engine";
import { JobsBatchIssueService } from "@usenullish/nullish-engine/payroll";
import { envDbUrl } from "@usenullish/nullish-env";
import { type StartedJobs, startJobs } from "../../src/start";
import type { TriggeredJobs } from "../../src/jobs.triggered";
import { DraftPayslipsWorker } from "../../src/jobs/workers/draft-payslips/worker";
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

const periods = DbSchema.Ledger.Periods.PeriodsSchema;
const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchJournalEntries = DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("JobsBatchIssueService", () => {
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
    await db.insert(periods).values({
      organizationId,
      startOn: new Date("2026-01-01"),
      endOn: new Date("2026-12-31"),
    });
    batchId = await createBatch({ db, organizationId });
  });

  const service = ({ id = batchId }: { id?: string } = {}) =>
    JobsBatchIssueService.create({ db, userId: TEST_USER_ID, batchId: id, jobs });

  const draftWithSalary = async () => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
    });
    await DraftPayslipsWorker.create({
      db,
      payload: { userId: TEST_USER_ID, batchId, exchangeRates: [] },
    }).draft();
  };

  const batchOf = async (id: string = batchId) => {
    const [batch] = await db.select().from(batches).where(eq(batches.id, id));
    return batch;
  };

  const payslipStatuses = () =>
    db.select({ status: payslips.status }).from(payslips).where(eq(payslips.batchId, batchId));

  const issueLinks = () =>
    db.select().from(batchJournalEntries).where(eq(batchJournalEntries.batchId, batchId));

  const otherOrganizationBatchId = async () => {
    const otherOrganizationId = await createOrganization({
      db,
      withAddress: false,
      userId: TEST_OTHER_USER_ID,
    });
    return createBatch({ db, organizationId: otherOrganizationId });
  };

  describe("issue", () => {
    test("triggers the job issuing the payslips and closing the batch", async () => {
      await draftWithSalary();
      await draftWithSalary();

      const result = await service().issue();

      expect(result.status).toBe("success");

      const batch = await waitFor(batchOf, (current) => current?.status === BatchStatus.ISSUED);

      expect(batch?.status).toBe(BatchStatus.ISSUED);
      expect(await payslipStatuses()).toEqual([
        { status: PayslipStatus.ISSUED },
        { status: PayslipStatus.ISSUED },
      ]);
      expect(await issueLinks()).toHaveLength(1);
    }, 15000);

    test("returns an EngineError for an issued batch", async () => {
      await db.update(batches).set({ status: BatchStatus.ISSUED }).where(eq(batches.id, batchId));

      const result = await service().issue();

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });

    test("returns an EngineError for a batch without draft payslip", async () => {
      const result = await service().issue();

      if (result.status === "success") {
        expect(true).toBeFalse();
        return;
      }

      expect(result.err).toBeInstanceOf(EngineError);
    });

    test("triggers no job for a batch without draft payslip", async () => {
      await service().issue();
      await new Promise((resolve) => setTimeout(resolve, 500));

      expect((await batchOf())?.status).toBe(BatchStatus.DRAFT);
    });

    test("returns an error Result for a batch of another organization", async () => {
      const result = await service({ id: await otherOrganizationBatchId() }).issue();

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a batch that does not exist", async () => {
      const result = await service({ id: crypto.randomUUID() }).issue();

      expect(result.status).toBe("error");
    });
  });

  describe("jobState", () => {
    test("returns the state of the job of the batch", async () => {
      await draftWithSalary();

      const started = await service().issue();

      if (started.status === "error") {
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
      await draftWithSalary();

      const started = await service().issue();

      if (started.status === "error") {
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
