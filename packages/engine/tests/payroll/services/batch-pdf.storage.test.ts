import { afterAll, beforeAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { drizzle } from "drizzle-orm/bun-sql";
import { SQL as BunSQL } from "bun";
import { join } from "node:path";
import { assertNonNullish } from "@usenullish/nullish-common";
import { envDbUrl } from "@usenullish/nullish-env";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { PdfOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import { Storage } from "@usenullish/nullish-storage";
import { StorageBatchPdfService } from "../../../src/payroll/services/batch-pdf.storage";
import {
  createOrganization,
  resetDb,
  seedUsers,
  TEST_OTHER_USER_ID,
  TEST_USER_ID,
} from "../../_test-utils";

const client = new BunSQL(envDbUrl());
const db = drizzle({ client });

const DOCUMENT_ID = "55555555-5555-4555-8555-555555555555";

const get = mock();

class TestStorage extends Storage {
  override put = mock();
  override get = get;
  override delete = mock();
}

describe("payroll/services/batch-pdf.storage", () => {
  let batchId: string;

  const stream = ({
    userId = TEST_USER_ID,
    output = PdfOutput.Joined,
  }: { userId?: string; output?: PdfOutput } = {}) =>
    StorageBatchPdfService.create({
      db,
      userId,
      batchId,
      storage: new TestStorage(),
    }).stream({ documentId: DOCUMENT_ID, output });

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
    get.mockReset().mockResolvedValue({ stream: new Blob(["the document"]).stream() });
  });

  afterAll(async () => {
    await resetDb(db);
    await client.close();
  });

  test.each([
    [PdfOutput.Joined, "pdf"],
    [PdfOutput.Split, "tar.gz"],
  ])("streams the %s payslips from the %s of the batch", async (output, extension) => {
    const result = await stream({ output });

    if (result.status === "error") {
      throw result.err;
    }

    expect(await new Response(result.result.stream).text()).toBe("the document");
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith({
      key: join(StoragePath.Payslips, batchId, `${DOCUMENT_ID}.${extension}`),
    });
  });

  test("returns an error when the document does not exist", async () => {
    get.mockRejectedValue(new Error("does not exist"));

    const result = await stream();

    expect(result.status).toBe("error");
  });

  test("refuses a user who is not a member of the organization", async () => {
    const result = await stream({ userId: TEST_OTHER_USER_ID });

    expect(result.status).toBe("error");
    expect(get).not.toHaveBeenCalled();
  });
});
