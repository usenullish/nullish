import { beforeEach, describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { SalaryCertificatesIssueJobsStateHandlers } from "../../../src/api/resources/_organizations+payroll+salary-certificates+issue+jobs";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

describe("organization salary certificates issue jobs", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: SalaryCertificatesIssueJobsStateHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const jobState = ({
    organizationId = context.organizationId,
    jobId = TEST_JOB_ID,
    user,
  }: {
    organizationId?: string;
    jobId?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/organizations/${organizationId}/payroll/salary-certificates/issue/jobs/${jobId}`,
      user,
    });

  const { IssueSalaryCertificatesJobStateResponseSchema: schema } =
    ApiSchema.SalaryCertificatesIssueJobs;

  beforeEach(() => {
    jobs.reset();
    jobs.payload = { organizationId: context.organizationId };
  });

  test("answers 401 without a session", async () => {
    const response = await jobState({});

    expect(response.status).toBe(401);
  });

  test("returns the state of an active job", async () => {
    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({ status: "active" });
  });

  test("returns the state to a reviewer", async () => {
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await jobState({ user: context.outsider });

    expect(response.status).toBe(200);
  });

  test("returns the state of a completed job", async () => {
    jobs.state = { status: "completed", result: null };

    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({ status: "completed", result: null });
  });

  test("returns the reason of a failed job", async () => {
    jobs.state = { status: "failed", reason: "Issue failed" };

    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "failed",
      reason: "Issue failed",
    });
  });

  test("refuses the job of another organization", async () => {
    jobs.payload = { organizationId: crypto.randomUUID() };

    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses the state to a user outside the organization", async () => {
    const response = await jobState({ user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an invalid organization id", async () => {
    const response = await jobState({ organizationId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid job id", async () => {
    const response = await jobState({ jobId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
