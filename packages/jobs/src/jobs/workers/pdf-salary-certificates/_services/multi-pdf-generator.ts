import { assertNonNullish } from "@usenullish/nullish-common";
import { PdfSalaryCertificatesOutput } from "@usenullish/nullish-schema/jobs";
import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import { join } from "node:path";
import { PdfGenerator } from "../../pdf-invoices/_services/pdf-generator";

interface Document {
  html: string;
  filename: `${string}.pdf`;
}

export class MultiPdfGenerator {
  readonly #generator: PdfGenerator;

  private constructor({ generator }: { generator: PdfGenerator }) {
    this.#generator = generator;
  }

  static async create(): Promise<MultiPdfGenerator> {
    return new this({ generator: await PdfGenerator.create() });
  }

  async render({
    documents,
    output: { path, documentId, format },
  }: {
    documents: Document[];
    output: { path: string; documentId: string; format: PdfSalaryCertificatesOutput };
  }): Promise<void> {
    if (format === PdfSalaryCertificatesOutput.Joined) {
      const [document] = documents;

      assertNonNullish(document, "Unexpected error while rendering PDF: No document to render.");

      await this.#generator.render({
        html: document.html,
        output: { path, filename: `${documentId}.pdf` },
      });

      return;
    }

    await this.#renderZip({ documents, path, documentId });
  }

  // Each PDF is written to the storage first, so that the browser never renders every page at once
  async #renderZip({
    documents,
    path,
    documentId,
  }: {
    documents: Document[];
    path: string;
    documentId: string;
  }): Promise<void> {
    const storage = FsStorageProvider.create();

    const pagesPath = join(path, documentId);

    const files: Record<string, Blob> = {};

    for (const { html, filename } of documents) {
      await this.#generator.render({ html, output: { path: pagesPath, filename } });

      const { stream } = await storage.get({ key: join(pagesPath, filename) });

      files[filename] = await new Response(stream).blob();
    }

    const archive = new Bun.Archive(files, { format: "zip" });

    await storage.put({ key: join(path, `${documentId}.zip`), body: await archive.bytes() });
  }
}
