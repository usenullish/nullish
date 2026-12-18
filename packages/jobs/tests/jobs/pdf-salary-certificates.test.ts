import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { join } from "node:path";
import { rm } from "node:fs/promises";
import { envDataDir, envDbUrl } from "@usenullish/nullish-env";
import { DbSchema, DefaultTemplateLanguage } from "@usenullish/nullish-schema/db";
import {
  type Jobs,
  PdfSalaryCertificatesOutput,
  StoragePath,
} from "@usenullish/nullish-schema/jobs";
import type { Common } from "@usenullish/nullish-schema/primitives";
import { setupJobQueuesDb } from "../../src/_setup";
import { PdfSalaryCertificatesJob } from "../../src/jobs/pdf-salary-certificates";
import { PdfGenerator } from "../../src/jobs/workers/_services/pdf-generator";
import {
  createContact,
  createEmployee,
  createEmployment,
  createOrganization,
  resetDb,
  seedUser,
  TEST_USER_ID,
} from "../_test-utils";

const dbUrl = envDbUrl();

const client = new BunSQL(dbUrl);
const db = drizzle({ client });

const certificates = DbSchema.Payroll.SalaryCertificates.SalaryCertificatesSchema;

type Payload = Jobs["PdfSalaryCertificates"]["Payload"];
type JobResult = Jobs["PdfSalaryCertificates"]["Result"];

class TestPdfSalaryCertificatesJob extends PdfSalaryCertificatesJob {
  static create({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): TestPdfSalaryCertificatesJob {
    return new this({ dbUrl });
  }

  run(args: { payload: Payload }): Promise<JobResult> {
    return this.worker(args);
  }
}

describe("PdfSalaryCertificatesJob", () => {
  let job: TestPdfSalaryCertificatesJob;
  let organizationId: string;
  let contactId: string;
  let employeeIds: [string, ...string[]];

  const createEmployeeWithCertificate = async (): Promise<string> => {
    const employeeId = await createEmployee({ db, organizationId });
    await createEmployment({ db, organizationId, employeeId });
    await db.insert(certificates).values({ organizationId, employeeId, year: 2026 });
    return employeeId;
  };

  const print = (payload: Pick<Payload, "output"> & Partial<Payload>) =>
    job.run({
      payload: {
        userId: TEST_USER_ID,
        organizationId,
        year: 2026,
        employeeIds,
        contactId,
        language: DefaultTemplateLanguage.DE,
        ...payload,
      },
    });

  const documentFile = (filename: string) =>
    Bun.file(join(envDataDir(), StoragePath.SalaryCertificates, organizationId, filename));

  beforeAll(async () => {
    await resetDb({ db });
    await seedUser({ db });

    organizationId = await createOrganization({ db, withAddress: true });
    contactId = await createContact({ db, organizationId });
    employeeIds = [await createEmployeeWithCertificate(), await createEmployeeWithCertificate()];

    await setupJobQueuesDb({ dbUrl });
    job = TestPdfSalaryCertificatesJob.create({ dbUrl });
  });

  afterAll(async () => {
    await job.stop();
    await PdfGenerator.close();
    await rm(join(envDataDir(), StoragePath.SalaryCertificates, organizationId), {
      recursive: true,
      force: true,
    });
    await resetDb({ db });
    await client.close();
  });

  test("writes one PDF when joined", async () => {
    const { documentId } = await print({ output: PdfSalaryCertificatesOutput.Joined });

    const content = await documentFile(`${documentId}.pdf`).text();

    expect(content).toStartWith("%PDF-");
    expect(await documentFile(`${documentId}.tar.gz`).exists()).toBeFalse();
  }, 15000);

  test("prints one A4 page per certificate when joined", async () => {
    const { documentId } = await print({ output: PdfSalaryCertificatesOutput.Joined });

    const content = await documentFile(`${documentId}.pdf`).text();

    expect(content.match(/\/Type\s*\/Page\b/g)).toHaveLength(employeeIds.length);
  }, 15000);

  test("writes an archive with one PDF per certificate when split", async () => {
    const { documentId } = await print({ output: PdfSalaryCertificatesOutput.Split });

    const archive = new Bun.Archive(await documentFile(`${documentId}.tar.gz`).bytes());
    const files = await archive.files();

    expect(files.size).toBe(employeeIds.length);
    expect([...files.keys()].every((name) => /^2026-\d+-Muster-Hans\.pdf$/.test(name))).toBeTrue();
  }, 30000);

  test("throws when an employee has no certificate of the year", async () => {
    await expect(print({ output: PdfSalaryCertificatesOutput.Joined, year: 2025 })).rejects.toThrow(
      "Some employees have no salary certificate of 2025",
    );
  });
});
