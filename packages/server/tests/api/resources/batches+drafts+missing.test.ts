import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  WageRecurrence,
} from "@usenullish/nullish-schema/db";
import { and, eq } from "drizzle-orm";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { BatchesDraftsMissingHandlers } from "../../../src/api/resources/_batches+drafts+missing";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const batchExchangeRates = DbSchema.Payroll.BatchExchangeRates.BatchExchangeRatesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const wages = DbSchema.Payroll.Wages.WagesSchema;
const wageTypes = DbSchema.Payroll.WageTypes.WageTypesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

describe("batch missing drafts", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesDraftsMissingHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const seed = async (): Promise<string> => {
    const [row] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(row);
    return row.id;
  };

  const createEmployee = async (): Promise<string> => {
    const [row] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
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
    assertNonNullish(row);
    return row.id;
  };

  const monthlySalaryId = async (): Promise<string> => {
    const [row] = await context.db
      .select()
      .from(wageTypes)
      .where(and(eq(wageTypes.organizationId, context.organizationId), eq(wageTypes.code, "1000")));
    assertNonNullish(row);
    return row.id;
  };

  const createWage = async ({ currency }: { currency: string }): Promise<string> => {
    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: await createEmployee(),
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

    await context.db.insert(wages).values({
      organizationId: context.organizationId,
      employmentId,
      wageTypeId: await monthlySalaryId(),
      startOn: new Date("2026-01-01"),
      quantity: 1,
      unitPrice: 600000n,
      currency,
      recurrence: WageRecurrence.MONTHLY,
    });

    return employmentId;
  };

  const createPayslip = async ({
    batchId,
    currency,
    exchangeRate,
  }: {
    batchId: string;
    currency: string;
    exchangeRate: number;
  }): Promise<void> => {
    const employmentId = await createWage({ currency });

    const [position] = await context.db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    if (currency !== "CHF") {
      await context.db
        .insert(batchExchangeRates)
        .values({ organizationId: context.organizationId, batchId, currency, exchangeRate })
        .onConflictDoNothing();
    }

    await context.db.insert(payslips).values({
      organizationId: context.organizationId,
      batchId,
      employmentId,
      positionId: position.id,
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
      currency,
      exchangeRate,
    });
  };

  const addMissing = ({
    batchId,
    user,
    body = { exchangeRates: [] },
    app,
  }: {
    batchId: string;
    user?: TestUser;
    body?: unknown;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/batches/${batchId}/drafts/missing`,
      method: "POST",
      user,
      body,
      app,
    });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await addMissing({ batchId: await seed() });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues the drafting for the caller", async () => {
    const batchId = await seed();

    const response = await addMissing({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema.parse(await response.json()),
    ).toEqual({ status: "queued", jobId: TEST_JOB_ID });
    expect(jobs.triggered).toEqual([{ batchId, userId: context.owner.id, exchangeRates: [] }]);
  });

  test("queues the drafting with the rates of the batch", async () => {
    const batchId = await seed();
    await createPayslip({ batchId, currency: "EUR", exchangeRate: 0.93 });
    await createWage({ currency: "EUR" });

    const response = await addMissing({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(jobs.triggered).toEqual([
      {
        batchId,
        userId: context.owner.id,
        exchangeRates: [{ currency: "EUR", exchangeRate: 0.93 }],
      },
    ]);
  });

  test("rejects the drafting with the currencies new to the batch", async () => {
    const batchId = await seed();
    await createPayslip({ batchId, currency: "EUR", exchangeRate: 0.93 });
    await createWage({ currency: "USD" });

    const response = await addMissing({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema.parse(await response.json()),
    ).toEqual({ status: "rejected", exchangeRates: ["USD"] });
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 422 for an issued batch", async () => {
    const batchId = await seed();
    await context.db
      .update(batches)
      .set({ status: BatchStatus.ISSUED })
      .where(eq(batches.id, batchId));

    const response = await addMissing({ batchId, user: context.owner });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: `Batch ${batchId} is issued`,
    });
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const response = await addMissing({ batchId: await seed(), user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 500 for a batch that does not exist", async () => {
    const response = await addMissing({ batchId: crypto.randomUUID(), user: context.owner });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for invalid exchange rates", async () => {
    const response = await addMissing({
      batchId: await seed(),
      user: context.owner,
      body: { exchangeRates: [{ currency: "EUR", exchangeRate: "high" }] },
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await addMissing({ batchId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the draftings", async () => {
    const batchId = await seed();
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.payslipsDraft + 1 })) {
      const response = await addMissing({ batchId, user: context.owner, app });

      statuses.push(response.status);
    }

    expect(
      statuses.slice(0, RATE_LIMITS.payslipsDraft).every((status) => status === 200),
    ).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
    expect(jobs.triggered).toHaveLength(RATE_LIMITS.payslipsDraft);
  });
});
