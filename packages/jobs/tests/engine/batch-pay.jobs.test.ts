import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { BatchStatus, DbSchema, PayslipStatus } from "@usenullish/nullish-schema/db";
import { EngineError } from "@usenullish/nullish-engine";
import { JobsBatchPayService } from "@usenullish/nullish-engine/payroll";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { envDbUrl } from "@usenullish/nullish-env";
import { type StartedJobs, startJobs } from "../../src/start";
import type { TriggeredJobs } from "../../src/jobs.triggered";
import { DraftPayslipsWorker } from "../../src/jobs/workers/draft-payslips/worker";
import { IssuePayslipsWorker } from "../../src/jobs/workers/issue-payslips/worker";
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
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

describe("JobsBatchPayService", () => {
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
    JobsBatchPayService.create({ db, userId: TEST_USER_ID, batchId: id, jobs });

  const payment = { currency: "CHF", exchangeRate: 1, validOn: new Date("2026-03-25") };

  const hire = async () => {
    const employeeId = await createEmployee({ db, organizationId });
    const { employmentId } = await createEmployment({ db, organizationId, employeeId });
    await createWage({
      db,
      organizationId,
      employmentId,
      wageTypeId: await wageTypeIdByCode({ db, organizationId, code: "1000" }),
    });
  };

  const issueWithSalaries = async (): Promise<string[]> => {
    await hire();
    await hire();

    await DraftPayslipsWorker.create({
      db,
      payload: { userId: TEST_USER_ID, batchId, exchangeRates: [] },
    }).draft();

    await IssuePayslipsWorker.create({ db, payload: { userId: TEST_USER_ID, batchId } }).issue();

    const rows = await db
      .select({ id: payslips.id })
      .from(payslips)
      .where(eq(payslips.batchId, batchId));
    return rows.map(({ id }) => id);
  };

  const batchOf = async () => {
    const [batch] = await db.select().from(batches).where(eq(batches.id, batchId));
    return batch;
  };

  const payslipStatus = async (id: string) => {
    const [payslip] = await db.select().from(payslips).where(eq(payslips.id, id));
    return payslip?.status;
  };

  const expectEngineError = (result: Awaited<ReturnType<JobsBatchPayService["pay"]>>) => {
    if (result.status === "success") {
      expect(true).toBeFalse();
      return;
    }

    expect(result.err).toBeInstanceOf(EngineError);
  };

  describe("pay", () => {
    test("triggers the job paying the payslips and the batch", async () => {
      const payslipIds = await issueWithSalaries();

      const result = await service().pay({ ...payment, payslipIds });

      expect(result.status).toBe("success");

      const batch = await waitFor(batchOf, (current) => current?.status === BatchStatus.PAID);

      expect(batch?.status).toBe(BatchStatus.PAID);
      expect(await Promise.all(payslipIds.map(payslipStatus))).toEqual([
        PayslipStatus.PAID,
        PayslipStatus.PAID,
      ]);
    }, 15000);

    test("pays only the selected payslips", async () => {
      const [selectedId, otherId] = await issueWithSalaries();

      if (selectedId === undefined || otherId === undefined) {
        expect(true).toBeFalse();
        return;
      }

      await service().pay({ ...payment, payslipIds: [selectedId] });

      await waitFor(
        () => payslipStatus(selectedId),
        (status) => status === PayslipStatus.PAID,
      );

      expect(await payslipStatus(otherId)).toBe(PayslipStatus.ISSUED);
      expect((await batchOf())?.status).toBe(BatchStatus.ISSUED);
    }, 15000);

    test("returns an EngineError for a draft batch", async () => {
      const result = await service().pay({ ...payment, payslipIds: [crypto.randomUUID()] });

      expectEngineError(result);
    });

    test("returns an EngineError for a payslip of another batch", async () => {
      await issueWithSalaries();

      const result = await service().pay({ ...payment, payslipIds: [crypto.randomUUID()] });

      expectEngineError(result);
    });

    test("returns an EngineError for a paid payslip", async () => {
      const [paidId, issuedId] = await issueWithSalaries();

      if (paidId === undefined || issuedId === undefined) {
        expect(true).toBeFalse();
        return;
      }

      await db.update(payslips).set({ status: PayslipStatus.PAID }).where(eq(payslips.id, paidId));

      const result = await service().pay({ ...payment, payslipIds: [paidId, issuedId] });

      expectEngineError(result);
    });

    test("returns an EngineError for a payment in another currency than the payslips", async () => {
      const payslipIds = await issueWithSalaries();

      const result = await service().pay({ ...payment, currency: "EUR", payslipIds });

      expectEngineError(result);
    });

    test("returns an error Result for the same payslip twice", async () => {
      const [payslipId] = await issueWithSalaries();

      if (payslipId === undefined) {
        expect(true).toBeFalse();
        return;
      }

      const result = await service().pay({ ...payment, payslipIds: [payslipId, payslipId] });

      expect(result.status).toBe("error");
    });

    test(`returns an error Result for more than ${PAY_PAYSLIPS_MAX} payslips`, async () => {
      const result = await service().pay({
        ...payment,
        payslipIds: Array.from({ length: PAY_PAYSLIPS_MAX + 1 }, () => crypto.randomUUID()),
      });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a batch of another organization", async () => {
      const otherOrganizationId = await createOrganization({
        db,
        withAddress: false,
        userId: TEST_OTHER_USER_ID,
      });

      const result = await service({
        id: await createBatch({ db, organizationId: otherOrganizationId }),
      }).pay({ ...payment, payslipIds: [crypto.randomUUID()] });

      expect(result.status).toBe("error");
    });

    test("returns an error Result for a batch that does not exist", async () => {
      const result = await service({ id: crypto.randomUUID() }).pay({
        ...payment,
        payslipIds: [crypto.randomUUID()],
      });

      expect(result.status).toBe("error");
    });
  });

  describe("jobState", () => {
    test("returns the state of the job of the batch", async () => {
      const payslipIds = await issueWithSalaries();

      const started = await service().pay({ ...payment, payslipIds });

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

    test("returns an error Result for a job that does not exist", async () => {
      const result = await service().jobState({ jobId: crypto.randomUUID() });

      expect(result.status).toBe("error");
    });
  });
});
