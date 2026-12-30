import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import {
  BatchStatus,
  CivilStatus,
  DbSchema,
  LegalSex,
  PayslipStatus,
} from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { BatchesPayHandlers } from "../../../src/api/resources/_batches+pay";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

describe("batch pay", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesPayHandlers,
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

  const createPayslip = async ({ batchId }: { batchId: string }): Promise<string> => {
    const [employee] = await context.db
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
    assertNonNullish(employee);

    const employmentId = await insertEmployment({
      db: context.db,
      organizationId: context.organizationId,
      employeeId: employee.id,
      startOn: new Date("2026-01-01"),
      workingScheduleId: await workingScheduleIdOf({
        db: context.db,
        organizationId: context.organizationId,
      }),
    });

    const [position] = await context.db
      .select()
      .from(positions)
      .where(eq(positions.employmentId, employmentId));
    assertNonNullish(position);

    const [payslip] = await context.db
      .insert(payslips)
      .values({
        organizationId: context.organizationId,
        batchId,
        employmentId,
        positionId: position.id,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
        currency: "CHF",
        exchangeRate: 1,
      })
      .returning();
    assertNonNullish(payslip);
    return payslip.id;
  };

  const issueBatch = async ({ batchId }: { batchId: string }): Promise<string> => {
    const payslipId = await createPayslip({ batchId });

    await context.db
      .update(payslips)
      .set({ status: PayslipStatus.ISSUED })
      .where(eq(payslips.id, payslipId));
    await context.db
      .update(batches)
      .set({ status: BatchStatus.ISSUED })
      .where(eq(batches.id, batchId));

    return payslipId;
  };

  const payment = { currency: "CHF", exchangeRate: 1, validOn: { __date__: "2026-03-25" } };

  const pay = ({
    batchId,
    payslipIds,
    user,
    app,
  }: {
    batchId: string;
    payslipIds: string[];
    user?: TestUser;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/batches/${batchId}/pay`,
      method: "POST",
      body: { ...payment, payslipIds },
      user,
      app,
    });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const batchId = await seed();
    const payslipId = await issueBatch({ batchId });

    const response = await pay({ batchId, payslipIds: [payslipId] });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues the payment for the caller", async () => {
    const batchId = await seed();
    const payslipId = await issueBatch({ batchId });

    const response = await pay({ batchId, payslipIds: [payslipId], user: context.owner });

    expect(response.status).toBe(200);
    expect(ApiSchema.BatchesPay.PayPayslipsResponseSchema.parse(await response.json())).toEqual({
      status: "queued",
      jobId: TEST_JOB_ID,
    });
    expect(jobs.triggered).toEqual([
      {
        batchId,
        userId: context.owner.id,
        payslipIds: [payslipId],
        currency: "CHF",
        exchangeRate: 1,
        validOn: "2026-03-25",
        bankRelationId: null,
      },
    ]);
  });

  test("answers 422 for a draft batch", async () => {
    const batchId = await seed();
    const payslipId = await createPayslip({ batchId });

    const response = await pay({ batchId, payslipIds: [payslipId], user: context.owner });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: `Batch ${batchId} is draft` });
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 422 for a payslip of another batch", async () => {
    const batchId = await seed();
    await issueBatch({ batchId });

    const response = await pay({
      batchId,
      payslipIds: [crypto.randomUUID()],
      user: context.owner,
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: `Some payslips are not in batch ${batchId}`,
    });
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 without payslip", async () => {
    const batchId = await seed();
    await issueBatch({ batchId });

    const response = await pay({ batchId, payslipIds: [], user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test(`answers 400 for more than ${PAY_PAYSLIPS_MAX} payslips`, async () => {
    const batchId = await seed();
    await issueBatch({ batchId });

    const response = await pay({
      batchId,
      payslipIds: Array.from({ length: PAY_PAYSLIPS_MAX + 1 }, () => crypto.randomUUID()),
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const batchId = await seed();
    const payslipId = await issueBatch({ batchId });

    const response = await pay({ batchId, payslipIds: [payslipId], user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await pay({
      batchId: "not-a-uuid",
      payslipIds: [crypto.randomUUID()],
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the payments", async () => {
    const batchId = await seed();
    const payslipId = await issueBatch({ batchId });
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.payslipsPay + 1 })) {
      const response = await pay({ batchId, payslipIds: [payslipId], user: context.owner, app });

      statuses.push(response.status);
    }

    expect(statuses.slice(0, RATE_LIMITS.payslipsPay).every((status) => status === 200)).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
    expect(jobs.triggered).toHaveLength(RATE_LIMITS.payslipsPay);
  });
});
