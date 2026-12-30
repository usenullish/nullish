import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { ISSUE_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import { CivilStatus, DbSchema, LegalSex } from "@usenullish/nullish-schema/db";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { SalaryCertificatesIssueJobsHandlers } from "../../../src/api/resources/_organizations+payroll+salary-certificates+issue";
import { ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const employees = DbSchema.Payroll.Employees.EmployeesSchema;
const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

describe("organization salary certificates issue", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: SalaryCertificatesIssueJobsHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const seed = async (): Promise<string> => {
    const [employee] = await context.db
      .insert(employees)
      .values({
        organizationId: context.organizationId,
        lastName: "Muster",
        firstName: "Anne",
        socialInsuranceNumber: "756.1234.5678.97",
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

    const [certificate] = await context.db
      .insert(certificates)
      .values({ organizationId: context.organizationId, employeeId: employee.id, year: 2026 })
      .returning();
    assertNonNullish(certificate);
    return employee.id;
  };

  const issue = ({
    organizationId = context.organizationId,
    employeeIds,
    user,
    app,
  }: {
    organizationId?: string;
    employeeIds: string[];
    user?: TestUser;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({
      path: `/organizations/${organizationId}/payroll/salary-certificates/issue`,
      method: "POST",
      body: { year: 2026, employeeIds },
      user,
      app,
    });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await issue({ employeeIds: [await seed()] });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues the issue for the caller", async () => {
    const employeeId = await seed();

    const response = await issue({ employeeIds: [employeeId], user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.SalaryCertificatesIssueJobs.IssueSalaryCertificatesResponseSchema.parse(
        await response.json(),
      ),
    ).toEqual({ status: "queued", jobId: TEST_JOB_ID });
    expect(jobs.triggered).toEqual([
      {
        organizationId: context.organizationId,
        userId: context.owner.id,
        year: 2026,
        employeeIds: [employeeId],
      },
    ]);
  });

  test("answers 400 without employee", async () => {
    const response = await issue({ employeeIds: [], user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for the same employee twice", async () => {
    const employeeId = await seed();

    const response = await issue({
      employeeIds: [employeeId, employeeId],
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test(`answers 400 for more than ${ISSUE_SALARY_CERTIFICATES_MAX} employees`, async () => {
    const response = await issue({
      employeeIds: Array.from({ length: ISSUE_SALARY_CERTIFICATES_MAX + 1 }, () =>
        crypto.randomUUID(),
      ),
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const response = await issue({
      employeeIds: [await seed()],
      user: context.outsider,
    });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await issue({
      organizationId: "not-a-uuid",
      employeeIds: [crypto.randomUUID()],
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the issues", async () => {
    const employeeIds = [await seed()];
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.salaryCertificatesIssue + 1 })) {
      const response = await issue({ employeeIds, user: context.owner, app });

      statuses.push(response.status);
    }

    expect(
      statuses.slice(0, RATE_LIMITS.salaryCertificatesIssue).every((status) => status === 200),
    ).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
    expect(jobs.triggered).toHaveLength(RATE_LIMITS.salaryCertificatesIssue);
  });
});
