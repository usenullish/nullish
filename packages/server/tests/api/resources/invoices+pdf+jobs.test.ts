import { beforeEach, describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { InvoicesPdfJobsHandlers } from "../../../src/api/resources/_invoices+pdf+jobs";
import {
  addReviewer,
  createDraftInvoiceWithLine,
  ResourceTest,
  type TestUser,
} from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

describe("invoice PDF jobs", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: InvoicesPdfJobsHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const seed = async (): Promise<string> => {
    const invoiceId = await createDraftInvoiceWithLine({
      db: context.db,
      organizationId: context.organizationId,
    });

    jobs.payload = { invoiceId };

    return invoiceId;
  };

  const jobState = ({
    invoiceId,
    jobId = TEST_JOB_ID,
    user,
  }: {
    invoiceId: string;
    jobId?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({ path: `/billing/invoices/${invoiceId}/pdf/jobs/${jobId}`, user });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await jobState({ invoiceId: await seed() });

    expect(response.status).toBe(401);
  });

  test("returns the state of an active job", async () => {
    const response = await jobState({ invoiceId: await seed(), user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.InvoicesPdf.PdfInvoiceJobStateResponseSchema.parse(await response.json()),
    ).toEqual({ status: "active" });
  });

  test("returns the state to a reviewer", async () => {
    const invoiceId = await seed();
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await jobState({ invoiceId, user: context.outsider });

    expect(response.status).toBe(200);
  });

  test("returns the document of a completed job", async () => {
    const invoiceId = await seed();
    const documentId = crypto.randomUUID();

    jobs.state = { status: "completed", result: { documentId } };

    const response = await jobState({ invoiceId, user: context.owner });

    expect(response.status).toBe(200);
    expect(
      ApiSchema.InvoicesPdf.PdfInvoiceJobStateResponseSchema.parse(await response.json()),
    ).toEqual({ status: "completed", result: { documentId } });
  });

  test("refuses the job of another invoice", async () => {
    const invoiceId = await seed();

    jobs.payload = { invoiceId: crypto.randomUUID() };

    const response = await jobState({ invoiceId, user: context.owner });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("refuses the state to a user outside the organization", async () => {
    const response = await jobState({ invoiceId: await seed(), user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an invalid invoice id", async () => {
    const response = await jobState({ invoiceId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });

  test("answers 400 for an invalid job id", async () => {
    const response = await jobState({
      invoiceId: await seed(),
      jobId: "not-a-uuid",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });
});
