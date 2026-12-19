import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { BatchesPdfJobsHandlers } from "../../../src/api/resources/_batches+pdf+jobs";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;

const DOCUMENT_ID = "55555555-5555-4555-8555-555555555555";

describe("batch PDF jobs", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesPdfJobsHandlers,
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

    jobs.payload = { batchId: row.id };

    return row.id;
  };

  const jobState = ({
    batchId,
    jobId = TEST_JOB_ID,
    user,
  }: {
    batchId: string;
    jobId?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({ path: `/payroll/batches/${batchId}/pdf/jobs/${jobId}`, user });

  const { PdfPayslipsJobStateResponseSchema: schema } = ApiSchema.BatchesPdf;

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await jobState({ batchId: await seed() });

    expect(response.status).toBe(401);
  });

  test("returns the state of an active job", async () => {
    const response = await jobState({ batchId: await seed(), user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({ status: "active" });
  });

  test("returns the state to a reviewer", async () => {
    const batchId = await seed();
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await jobState({ batchId, user: context.outsider });

    expect(response.status).toBe(200);
  });

  test("returns the state of a completed job", async () => {
    const batchId = await seed();

    jobs.state = { status: "completed", result: { documentId: DOCUMENT_ID } };

    const response = await jobState({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "completed",
      result: { documentId: DOCUMENT_ID },
    });
  });

  test("returns the reason of a failed job", async () => {
    const batchId = await seed();

    jobs.state = { status: "failed", reason: "Payment failed" };

    const response = await jobState({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "failed",
      reason: "Payment failed",
    });
  });

  test("refuses the job of another batch", async () => {
    const batchId = await seed();

    jobs.payload = { batchId: crypto.randomUUID() };

    const response = await jobState({ batchId, user: context.owner });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses the state to a user outside the organization", async () => {
    const response = await jobState({ batchId: await seed(), user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await jobState({ batchId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid job id", async () => {
    const response = await jobState({
      batchId: await seed(),
      jobId: "not-a-uuid",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
