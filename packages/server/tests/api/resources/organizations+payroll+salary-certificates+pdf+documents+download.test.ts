import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { PdfSalaryCertificatesOutput, StoragePath } from "@usenullish/nullish-schema/jobs";
import { SalaryCertificatesPdfDocumentsDownloadHandlers } from "../../../src/api/resources/_organizations+payroll+salary-certificates+pdf+documents+download";
import { addReviewer, ResourceTest, type TestUser } from "./_test-utils";
import { TestJobs, TestStorage } from "./_test-workers";

describe("organization salary certificates PDF documents download", () => {
  const storage = new TestStorage();

  const context = ResourceTest.init({
    resource: SalaryCertificatesPdfDocumentsDownloadHandlers,
    workers: { jobs: new TestJobs(), storage },
  });

  const seed = ({ extension = "pdf" }: { extension?: string } = {}): string => {
    const documentId = crypto.randomUUID();

    storage.seed({
      key: join(
        StoragePath.SalaryCertificates,
        context.organizationId,
        `${documentId}.${extension}`,
      ),
      content: "the document",
    });

    return documentId;
  };

  const download = ({
    organizationId = context.organizationId,
    documentId,
    output = PdfSalaryCertificatesOutput.Joined,
    user,
  }: {
    organizationId?: string;
    documentId: string;
    output?: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/organizations/${organizationId}/payroll/salary-certificates/pdf/documents/${output}/${documentId}/download`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await download({ documentId: seed() });

    expect(response.status).toBe(401);
  });

  test("downloads the joined certificates as a PDF", async () => {
    const response = await download({ documentId: seed(), user: context.owner });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      `inline; filename="salary-certificates-${context.organizationId}.pdf"`,
    );
    expect(await response.text()).toBe("the document");
  });

  test("downloads the split certificates as an archive", async () => {
    const response = await download({
      documentId: seed({ extension: "tar.gz" }),
      output: PdfSalaryCertificatesOutput.Split,
      user: context.owner,
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/gzip");
    expect(response.headers.get("Content-Disposition")).toBe(
      `attachment; filename="salary-certificates-${context.organizationId}.tar.gz"`,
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
    ["organization", { organizationId: "not-a-uuid", documentId: crypto.randomUUID() }],
    ["document", { documentId: "not-a-uuid" }],
  ])("answers 400 for an invalid %s id", async (_name, args) => {
    const response = await download({ ...args, user: context.owner });

    expect(response.status).toBe(400);
  });
});
