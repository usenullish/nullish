import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema, DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import { PdfOutput, TriggeredJobKey } from "@usenullish/nullish-schema/jobs";
import { PDF_PAYSLIPS_MAX, type Services } from "@usenullish/nullish-schema/services";
import { JobsBatchPdfService } from "../../../src/payroll/services/batch-pdf.jobs";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_MISSING_ID,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

type GeneratePdfPayslipsArgs = Services["Payroll"]["GeneratePdfPayslips"]["Args"];

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const JOB_ID = "33333333-3333-4333-8333-333333333333";
const PAYSLIP_ID = "44444444-4444-4444-8444-444444444444";
const TEMPLATE_ID = "55555555-5555-4555-8555-555555555555";

describe("payroll/services/batch-pdf.jobs", () => {
  let batchId: string;

  const trigger = mock();
  const getPayload = mock();
  const getState = mock();

  const service = ({
    userId = TEST_USER_ID,
    id = batchId,
  }: { userId?: string; id?: string } = {}) =>
    JobsBatchPdfService.create({
      db,
      userId,
      batchId: id,
      jobs: { trigger, getPayload, getState },
    });

  const args = (overrides: Partial<GeneratePdfPayslipsArgs> = {}): GeneratePdfPayslipsArgs => ({
    payslipIds: [PAYSLIP_ID],
    template: { type: "default", language: DefaultTemplateLanguage.DE },
    output: PdfOutput.Joined,
    ...overrides,
  });

  beforeAll(async () => {
    await resetDb(db);
    await seedUsers(db);

    const [batch] = await db
      .insert(DbSchema.Payroll.Batches.BatchesSchema)
      .values({
        organizationId: await createOrganization(db, TEST_USER_ID),
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(batch);
    batchId = batch.id;
  });

  beforeEach(() => {
    trigger.mockReset().mockResolvedValue({ jobId: JOB_ID });
    getPayload.mockReset().mockResolvedValue({ batchId });
    getState.mockReset().mockResolvedValue({ status: "active" });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  describe("generatePdf", () => {
    test.each([
      ["default", { type: "default", language: DefaultTemplateLanguage.FR }],
      ["custom", { type: "custom", id: TEMPLATE_ID }],
    ] satisfies [string, GeneratePdfPayslipsArgs["template"]][])(
      "triggers the job with a %s template",
      async (_, template) => {
        const result = await service().generatePdf(args({ template }));

        expect(result).toEqual({ status: "success", result: { jobId: JOB_ID } });
        expect(trigger).toHaveBeenCalledTimes(1);
        expect(trigger).toHaveBeenCalledWith({
          key: TriggeredJobKey.PdfPayslips,
          payload: { batchId, userId: TEST_USER_ID, ...args({ template }) },
        });
      },
    );

    test.each([
      ["no payslip", []],
      ["the same payslip twice", [PAYSLIP_ID, PAYSLIP_ID]],
      [
        `more than ${PDF_PAYSLIPS_MAX} payslips`,
        Array.from({ length: PDF_PAYSLIPS_MAX + 1 }, () => crypto.randomUUID()),
      ],
    ])("refuses %s", async (_, payslipIds) => {
      const result = await service().generatePdf(args({ payslipIds }));

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses an unknown batch", async () => {
      const result = await service({ id: TEST_MISSING_ID }).generatePdf(args());

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });

    test("refuses a user who is not a member of the organization", async () => {
      const result = await service({ userId: TEST_OTHER_USER_ID }).generatePdf(args());

      expect(result.status).toBe("error");
      expect(trigger).not.toHaveBeenCalled();
    });
  });

  describe("jobState", () => {
    test("returns the state of a job of the batch", async () => {
      const result = await service().jobState({ jobId: JOB_ID });

      expect(result).toEqual({ status: "success", result: { status: "active" } });
      expect(getState).toHaveBeenCalledWith({ key: TriggeredJobKey.PdfPayslips, jobId: JOB_ID });
    });

    test("refuses a job of another batch", async () => {
      getPayload.mockResolvedValue({ batchId: TEST_MISSING_ID });

      const result = await service().jobState({ jobId: JOB_ID });

      expect(result.status).toBe("error");
      expect(getState).not.toHaveBeenCalled();
    });

    test("refuses a user who is not a member of the organization", async () => {
      const result = await service({ userId: TEST_OTHER_USER_ID }).jobState({ jobId: JOB_ID });

      expect(result.status).toBe("error");
      expect(getState).not.toHaveBeenCalled();
    });
  });
});
