import { beforeEach, describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { SalaryCertificatesPdfJobsHandlers } from "../../../src/api/resources/_organizations+payroll+salary-certificates+pdf+jobs";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const DOCUMENT_ID = "55555555-5555-4555-8555-555555555555";

describe("organization salary certificates PDF jobs", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: SalaryCertificatesPdfJobsHandlers,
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
      path: `/organizations/${organizationId}/payroll/salary-certificates/pdf/jobs/${jobId}`,
      user,
    });

  const { PdfSalaryCertificatesJobStateResponseSchema: schema } = ApiSchema.SalaryCertificatesPdf;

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
    jobs.state = { status: "completed", result: { documentId: DOCUMENT_ID } };

    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "completed",
      result: { documentId: DOCUMENT_ID },
    });
  });

  test("returns the reason of a failed job", async () => {
    jobs.state = { status: "failed", reason: "PDF failed" };

    const response = await jobState({ user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "failed",
      reason: "PDF failed",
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
