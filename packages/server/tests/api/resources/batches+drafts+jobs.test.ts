import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { BatchesDraftsJobsHandlers } from "../../../src/api/resources/_batches+drafts+jobs";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;

describe("batch drafts jobs", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesDraftsJobsHandlers,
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
    context.request({ path: `/payroll/batches/${batchId}/drafts/jobs/${jobId}`, user });

  const { DraftPayslipsJobStateResponseSchema: schema } = ApiSchema.BatchesDrafts;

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

    jobs.state = { status: "completed", result: null };

    const response = await jobState({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({ status: "completed", result: null });
  });

  test("returns the reason of a failed job", async () => {
    const batchId = await seed();

    jobs.state = { status: "failed", reason: "Drafting failed" };

    const response = await jobState({ batchId, user: context.owner });

    expect(response.status).toBe(200);
    expect(schema.parse(await response.json())).toEqual({
      status: "failed",
      reason: "Drafting failed",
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
