import { beforeEach, describe, expect, test } from "bun:test";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { InvoicesPdfGenerateHandlers } from "../../../src/api/resources/_invoices+pdf+generate";
import {
  addReviewer,
  createDraftInvoiceWithLine,
  ResourceTest,
  testInvoiceAction,
} from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

describe("invoice PDF generate", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: InvoicesPdfGenerateHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const body = { template: { type: "default", language: DefaultTemplateLanguage.EN } };

  const seed = (): Promise<string> =>
    createDraftInvoiceWithLine({ db: context.db, organizationId: context.organizationId });

  const pathOf = (invoiceId: string): string => `/billing/invoices/${invoiceId}/pdf/generate`;

  beforeEach(() => {
    jobs.reset();
  });

  testInvoiceAction({ context, action: "pdf/generate", seed, body });

  test("queues the generation for the caller", async () => {
    const invoiceId = await seed();

    const response = await context.request({
      path: pathOf(invoiceId),
      method: "POST",
      user: context.owner,
      body,
    });

    expect(response.status).toBe(200);
    expect(ApiSchema.InvoicesPdf.PdfInvoiceResponseSchema.parse(await response.json())).toEqual({
      status: "queued",
      jobId: TEST_JOB_ID,
    });
    expect(jobs.triggered).toEqual([{ invoiceId, userId: context.owner.id, ...body }]);
  });

  test("queues the generation for a reviewer", async () => {
    const invoiceId = await seed();
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await context.request({
      path: pathOf(invoiceId),
      method: "POST",
      user: context.outsider,
      body,
    });

    expect(response.status).toBe(200);
    expect(jobs.triggered).toEqual([{ invoiceId, userId: context.outsider.id, ...body }]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const invoiceId = await seed();

    await context.request({
      path: pathOf(invoiceId),
      method: "POST",
      user: context.outsider,
      body,
    });

    expect(jobs.triggered).toEqual([]);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an unknown template", async () => {
    const invoiceId = await seed();

    const response = await context.request({
      path: pathOf(invoiceId),
      method: "POST",
      user: context.owner,
      body: { template: { type: "unknown" } },
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the generations", async () => {
    const invoiceId = await seed();
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.pdfGenerate + 1 })) {
      const response = await context.request({
        path: pathOf(invoiceId),
        method: "POST",
        user: context.owner,
        body,
        app,
      });

      statuses.push(response.status);
    }

    expect(statuses.slice(0, RATE_LIMITS.pdfGenerate).every((status) => status === 200)).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
  });
});
