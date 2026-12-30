import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { BatchStatus, CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { eq } from "drizzle-orm";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { BatchesIssueHandlers } from "../../../src/api/resources/_batches+issue";
import { insertEmployment, ResourceTest, type TestUser, workingScheduleIdOf } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;
const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const positions = DbSchema.Payroll.Employments.PositionsSchema;
const payslips = DbSchema.Payroll.Payslips.PayslipsSchema;

describe("batch issue", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesIssueHandlers,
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

  const createDraftPayslip = async ({ batchId }: { batchId: string }): Promise<void> => {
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

    await context.db.insert(payslips).values({
      organizationId: context.organizationId,
      batchId,
      employmentId,
      positionId: position.id,
      startOn: new Date("2026-03-01"),
      endOn: new Date("2026-03-31"),
      currency: "CHF",
      exchangeRate: 1,
    });
  };

  const issue = ({
    batchId,
    user,
    app,
  }: {
    batchId: string;
    user?: TestUser;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({ path: `/payroll/batches/${batchId}/issue`, method: "POST", user, app });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const batchId = await seed();
    await createDraftPayslip({ batchId });

    const response = await issue({ batchId });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues the issuing for the caller", async () => {
    const batchId = await seed();
    await createDraftPayslip({ batchId });

    const response = await issue({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(ApiSchema.BatchesIssue.IssuePayslipsResponseSchema.parse(await response.json())).toEqual(
      { status: "queued", jobId: TEST_JOB_ID },
    );
    expect(jobs.triggered).toEqual([{ batchId, userId: context.owner.id }]);
  });

  test("answers 422 for a batch without draft payslip", async () => {
    const batchId = await seed();

    const response = await issue({ batchId, user: context.owner });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: `Batch ${batchId} has no draft payslip to issue`,
    });
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 422 for an issued batch", async () => {
    const batchId = await seed();
    await context.db
      .update(batches)
      .set({ status: BatchStatus.ISSUED })
      .where(eq(batches.id, batchId));

    const response = await issue({ batchId, user: context.owner });

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: `Batch ${batchId} is issued`,
    });
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const batchId = await seed();
    await createDraftPayslip({ batchId });

    const response = await issue({ batchId, user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 500 for a batch that does not exist", async () => {
    const response = await issue({ batchId: crypto.randomUUID(), user: context.owner });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await issue({ batchId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the issues", async () => {
    const batchId = await seed();
    await createDraftPayslip({ batchId });
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.payslipsIssue + 1 })) {
      const response = await issue({ batchId, user: context.owner, app });

      statuses.push(response.status);
    }

    expect(
      statuses.slice(0, RATE_LIMITS.payslipsIssue).every((status) => status === 200),
    ).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
    expect(jobs.triggered).toHaveLength(RATE_LIMITS.payslipsIssue);
  });
});
