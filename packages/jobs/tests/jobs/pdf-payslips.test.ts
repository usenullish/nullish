import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { envDataDir, envDbUrl } from "@usenullish/nullish-env";
import { DefaultTemplateLanguage, DocumentType } from "@usenullish/nullish-schema/db";
import { type Jobs, PdfPayslipsOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { setupJobQueuesDb } from "../../src/_setup";
import { PdfPayslipsJob } from "../../src/jobs/pdf-payslips";
import { PdfGenerator } from "../../src/jobs/workers/_services/pdf-generator";
import {
  createBatch,
  createEmployee,
  createEmployment,
  createOrganization,
  createPayslip,
  createTemplate,
  resetDb,
  seedUser,
  TEST_USER_ID,
} from "../_test-utils";

const dbUrl = envDbUrl();

const client = new BunSQL(dbUrl);
const db = drizzle({ client });

type Payload = Jobs["PdfPayslips"]["Payload"];
type JobResult = Jobs["PdfPayslips"]["Result"];

class TestPdfPayslipsJob extends PdfPayslipsJob {
  static create({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): TestPdfPayslipsJob {
    return new this({ dbUrl });
  }

  run(args: { payload: Payload }): Promise<JobResult> {
    return this.worker(args);
  }
}

describe("PdfPayslipsJob", () => {
  let job: TestPdfPayslipsJob;
  let organizationId: string;
  let batchId: string;
  let payslipIds: [string, ...string[]];

  const print = (payload: Pick<Payload, "output"> & Partial<Payload>) =>
    job.run({
      payload: {
        userId: TEST_USER_ID,
        batchId,
        payslipIds,
        template: { type: "default", language: DefaultTemplateLanguage.DE },
        ...payload,
      },
    });

  const documentFile = (filename: string) =>
    Bun.file(join(envDataDir(), StoragePath.Payslips, batchId, filename));

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });

    organizationId = await createOrganization({ db, withAddress: true });
    batchId = await createBatch({ db, organizationId });

    const createEmployeePayslip = async (): Promise<string> => {
      const employeeId = await createEmployee({ db, organizationId });
      const employment = await createEmployment({ db, organizationId, employeeId });
      return await createPayslip({ db, organizationId, batchId, ...employment });
    };

    payslipIds = [await createEmployeePayslip(), await createEmployeePayslip()];

    await setupJobQueuesDb({ dbUrl });
    job = TestPdfPayslipsJob.create({ dbUrl });
  });

  afterAll(async () => {
    await job.stop();
    await PdfGenerator.close();
    await rm(join(envDataDir(), StoragePath.Payslips, batchId), { recursive: true, force: true });
    await resetDb({ db });
    await client.close();
  });

  test("writes one PDF with one page per payslip when joined", async () => {
    const { documentId } = await print({ output: PdfPayslipsOutput.Joined });

    const content = await documentFile(`${documentId}.pdf`).text();

    expect(content).toStartWith("%PDF-");
    expect(content.match(/\/Type\s*\/Page\b/g)).toHaveLength(payslipIds.length);
    expect(await documentFile(`${documentId}.tar.gz`).exists()).toBeFalse();
  }, 15000);

  test("writes an archive with one PDF per payslip when split", async () => {
    const { documentId } = await print({ output: PdfPayslipsOutput.Split });

    const archive = new Bun.Archive(await documentFile(`${documentId}.tar.gz`).bytes());
    const files = await archive.files();

    expect(files.size).toBe(payslipIds.length);
  }, 30000);

  test("writes an archive for a single payslip when split", async () => {
    const [payslipId] = payslipIds;

    const { documentId } = await print({
      output: PdfPayslipsOutput.Split,
      payslipIds: [payslipId],
    });

    const archive = new Bun.Archive(await documentFile(`${documentId}.tar.gz`).bytes());
    const files = await archive.files();

    expect([...files.keys()]).toEqual(["2026-03-1-Muster-Hans.pdf"]);
  }, 30000);

  test("writes one PDF with a custom template", async () => {
    const id = await createTemplate({
      db,
      organizationId,
      type: DocumentType.PAYSLIP,
      html: "<html><body>[% for payslip in nullish.payslips %]<p>[[ payslip.employee.lastName ]] [[ payslip.toPay ]]</p>[% endfor %]</body></html>",
    });

    const { documentId } = await print({
      output: PdfPayslipsOutput.Joined,
      template: { type: "custom", id },
    });

    const content = await documentFile(`${documentId}.pdf`).text();

    expect(content).toStartWith("%PDF-");
    expect(content.match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  }, 15000);

  test("throws when the template belongs to another organization", async () => {
    const otherOrganizationId = await createOrganization({ db, withAddress: true });
    const id = await createTemplate({
      db,
      organizationId: otherOrganizationId,
      type: DocumentType.PAYSLIP,
    });

    await expect(
      print({ output: PdfPayslipsOutput.Joined, template: { type: "custom", id } }),
    ).rejects.toThrow("does not belong to the organization");
  });

  test("throws when the template content does not exist", async () => {
    await expect(
      print({
        output: PdfPayslipsOutput.Joined,
        template: { type: "custom", id: crypto.randomUUID() },
      }),
    ).rejects.toThrow("Template content");
  });

  test("throws when a payslip does not exist", async () => {
    await expect(
      print({ output: PdfPayslipsOutput.Joined, payslipIds: [crypto.randomUUID()] }),
    ).rejects.toThrow("Some payslips do not exist in the batch");
  });
});
