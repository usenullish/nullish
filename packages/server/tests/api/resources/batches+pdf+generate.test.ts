import { beforeEach, describe, expect, test } from "bun:test";
import { assertNonNullish } from "@usenullish/nullish-common";
import { type Api, ApiSchema } from "@usenullish/nullish-schema/server";
import { PDF_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import { DbSchema, DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import { RATE_LIMITS } from "../../../src/api/middlewares/rate-limit";
import { BatchesPdfGenerateHandlers } from "../../../src/api/resources/_batches+pdf+generate";
import { ResourceTest, type TestUser } from "./_test-utils";
import { TEST_JOB_ID, TestJobs, TestStorage } from "./_test-workers";

type GeneratePdfPayslipsBody = Api["BatchesPdf"]["Client"]["GeneratePdfPayslipsBody"];

const batches = DbSchema.Payroll.Batches.BatchesSchema;

const PAYSLIP_ID = "44444444-4444-4444-8444-444444444444";
const TEMPLATE_ID = "55555555-5555-4555-8555-555555555555";

describe("batch PDF generate", () => {
  const jobs = new TestJobs();

  const context = ResourceTest.init({
    resource: BatchesPdfGenerateHandlers,
    workers: { jobs, storage: new TestStorage() },
  });

  const seed = async (): Promise<string> => {
    const [batch] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(batch);
    return batch.id;
  };

  const body = (overrides: Partial<GeneratePdfPayslipsBody> = {}): GeneratePdfPayslipsBody => ({
    payslipIds: [PAYSLIP_ID],
    template: { type: "default", language: DefaultTemplateLanguage.DE },
    output: PdfOutput.Joined,
    ...overrides,
  });

  const generate = ({
    batchId,
    body: requestBody = body(),
    user,
    app,
  }: {
    batchId: string;
    body?: GeneratePdfPayslipsBody;
    user?: TestUser;
    app?: ReturnType<typeof context.createApp>;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/batches/${batchId}/pdf/generate`,
      method: "POST",
      body: requestBody,
      user,
      app,
    });

  beforeEach(() => {
    jobs.reset();
  });

  test("answers 401 without a session", async () => {
    const response = await generate({ batchId: await seed() });

    expect(response.status).toBe(401);
    expect(jobs.triggered).toEqual([]);
  });

  test.each([
    ["default", { type: "default", language: DefaultTemplateLanguage.FR }],
    ["custom", { type: "custom", id: TEMPLATE_ID }],
  ] satisfies [string, GeneratePdfPayslipsBody["template"]][])(
    "queues the generation with a %s template for the caller",
    async (_name, template) => {
      const batchId = await seed();

      const response = await generate({
        batchId,
        body: body({ template }),
        user: context.owner,
      });

      expect(response.status).toBe(200);
      expect(ApiSchema.BatchesPdf.PdfPayslipsResponseSchema.parse(await response.json())).toEqual({
        status: "queued",
        jobId: TEST_JOB_ID,
      });
      expect(jobs.triggered).toEqual([
        { batchId, userId: context.owner.id, ...body({ template }) },
      ]);
    },
  );

  test.each([
    ["without payslip", []],
    ["for the same payslip twice", [PAYSLIP_ID, PAYSLIP_ID]],
    [
      `for more than ${PDF_PAYSLIPS_MAX} payslips`,
      Array.from({ length: PDF_PAYSLIPS_MAX + 1 }, () => crypto.randomUUID()),
    ],
  ])("answers 400 %s", async (_name, payslipIds) => {
    const response = await generate({
      batchId: await seed(),
      body: body({ payslipIds }),
      user: context.owner,
    });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("queues nothing for a user outside the organization", async () => {
    const response = await generate({ batchId: await seed(), user: context.outsider });

    expect(response.status).toBe(500);
    expect(context.consoleError).toHaveBeenCalled();
    expect(jobs.triggered).toEqual([]);
  });

  test("answers 400 for an invalid batch id", async () => {
    const response = await generate({ batchId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
    expect(jobs.triggered).toEqual([]);
  });

  test("limits the generations", async () => {
    const batchId = await seed();
    const app = context.createApp();
    const statuses: number[] = [];

    for (const _ of Array.from({ length: RATE_LIMITS.pdfGenerate + 1 })) {
      const response = await generate({ batchId, user: context.owner, app });

      statuses.push(response.status);
    }

    expect(statuses.slice(0, RATE_LIMITS.pdfGenerate).every((status) => status === 200)).toBeTrue();
    expect(statuses.at(-1)).toBe(429);
  });
});
