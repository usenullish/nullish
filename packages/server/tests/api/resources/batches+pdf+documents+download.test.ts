import { beforeEach, describe, expect, test } from "bun:test";
import { join } from "node:path";
import { assertNonNullish } from "@usenullish/nullish-common";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { PdfOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import { BatchesPdfDocumentsDownloadHandlers } from "../../../src/api/resources/_batches+pdf+documents+download";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TestJobs, TestStorage } from "./_test-workers";

const batches = DbSchema.Payroll.Batches.BatchesSchema;

describe("batch PDF documents download", () => {
  const storage = new TestStorage();

  const context = ResourceTest.init({
    resource: BatchesPdfDocumentsDownloadHandlers,
    workers: { jobs: new TestJobs(), storage },
  });

  let batchId: string;

  beforeEach(async () => {
    const [batch] = await context.db
      .insert(batches)
      .values({
        organizationId: context.organizationId,
        startOn: new Date("2026-03-01"),
        endOn: new Date("2026-03-31"),
      })
      .returning();
    assertNonNullish(batch);
    batchId = batch.id;
  });

  const seed = ({ extension = "pdf" }: { extension?: string } = {}): string => {
    const documentId = crypto.randomUUID();

    storage.seed({
      key: join(StoragePath.Payslips, batchId, `${documentId}.${extension}`),
      content: "the document",
    });

    return documentId;
  };

  const download = ({
    id = batchId,
    documentId,
    output = PdfOutput.Joined,
    user,
  }: {
    id?: string;
    documentId: string;
    output?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/payroll/batches/${id}/pdf/documents/${output}/${documentId}/download`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await download({ documentId: seed() });

    expect(response.status).toBe(401);
  });

  test("downloads the joined payslips as a PDF", async () => {
    const response = await download({ documentId: seed(), user: context.owner });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      `inline; filename="payslips-${batchId}.pdf"`,
    );
    expect(await response.text()).toBe("the document");
  });

  test("downloads the split payslips as an archive", async () => {
    const response = await download({
      documentId: seed({ extension: "tar.gz" }),
      output: PdfOutput.Split,
      user: context.owner,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/gzip");
    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="payslips-${batchId}.tar.gz"`,
    );
    expect(await response.text()).toBe("the document");
  });

  test("downloads the document as a reviewer", async () => {
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await download({ documentId: seed(), user: context.outsider });

    expect(response.status).toBe(200);
  });

  test("answers 404 to a user outside the organization", async () => {
    const response = await download({ documentId: seed(), user: context.outsider });

    expect(response.status).toBe(404);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 404 for a document that does not exist", async () => {
    const response = await download({ documentId: crypto.randomUUID(), user: context.owner });

    expect(response.status).toBe(404);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an unknown output", async () => {
    const response = await download({
      documentId: seed(),
      output: "unknown",
      user: context.owner,
    });

    expect(response.status).toBe(400);
  });

  test.each([
    ["batch", { id: "not-a-uuid", documentId: crypto.randomUUID() }],
    ["document", { documentId: "not-a-uuid" }],
  ])("answers 400 for an invalid %s id", async (_name, args) => {
    const response = await download({ ...args, user: context.owner });

    expect(response.status).toBe(400);
  });
});
