import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { StoragePath } from "@usenullish/nullish-schema/jobs";
import { InvoicesPdfDocumentsDownloadHandlers } from "../../../src/api/resources/_invoices+pdf+documents+download";
import {
  addReviewer,
  createDraftInvoiceWithLine,
  ResourceTest,
  type TestUser,
} from "./_test-utils";
import { TestJobs, TestStorage } from "./_test-workers";

describe("invoice PDF documents download", () => {
  const storage = new TestStorage();

  const context = ResourceTest.init({
    resource: InvoicesPdfDocumentsDownloadHandlers,
    workers: { jobs: new TestJobs(), storage },
  });

  const seed = async (): Promise<{ invoiceId: string; documentId: string }> => {
    const invoiceId = await createDraftInvoiceWithLine({
      db: context.db,
      organizationId: context.organizationId,
    });
    const documentId = crypto.randomUUID();

    storage.seed({
      key: join(StoragePath.Invoices, invoiceId, `${documentId}.pdf`),
      content: "the document",
    });

    return { invoiceId, documentId };
  };

  const download = ({
    invoiceId,
    documentId,
    user,
  }: {
    invoiceId: string;
    documentId: string;
    user?: TestUser;
  }): Promise<Response> =>
    context.request({
      path: `/billing/invoices/${invoiceId}/pdf/documents/${documentId}/download`,
      user,
    });

  test("answers 401 without a session", async () => {
    const response = await download(await seed());

    expect(response.status).toBe(401);
  });

  test("downloads the document of the invoice", async () => {
    const { invoiceId, documentId } = await seed();

    const response = await download({ invoiceId, documentId, user: context.owner });

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(response.headers.get("Content-Disposition")).toBe(
      `inline; filename="invoice-${invoiceId}.pdf"`,
    );
    expect(await response.text()).toBe("the document");
  });

  test("downloads the document as a reviewer", async () => {
    const { invoiceId, documentId } = await seed();
    await addReviewer({
      db: context.db,
      organizationId: context.organizationId,
      user: context.outsider,
    });

    const response = await download({ invoiceId, documentId, user: context.outsider });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("the document");
  });

  test("answers 404 to a user outside the organization", async () => {
    const response = await download({ ...(await seed()), user: context.outsider });

    expect(response.status).toBe(404);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 404 for a document that does not exist", async () => {
    const { invoiceId } = await seed();

    const response = await download({
      invoiceId,
      documentId: crypto.randomUUID(),
      user: context.owner,
    });

    expect(response.status).toBe(404);
    expect(context.consoleError).toHaveBeenCalled();
  });

  test("answers 400 for an invalid document id", async () => {
    const { invoiceId } = await seed();

    const response = await download({ invoiceId, documentId: "not-a-uuid", user: context.owner });

    expect(response.status).toBe(400);
  });
});
