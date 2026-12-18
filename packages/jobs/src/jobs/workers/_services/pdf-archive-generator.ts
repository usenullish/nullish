import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import { basename, join } from "node:path";
import { PdfGenerator } from "./pdf-generator";

interface Document {
  html: string;
  filename: `${string}.pdf`;
}

export class PdfArchiveGenerator {
  readonly #generator: PdfGenerator;

  private constructor({ generator }: { generator: PdfGenerator }) {
    this.#generator = generator;
  }

  static async create(): Promise<PdfArchiveGenerator> {
    return new this({ generator: await PdfGenerator.create() });
  }

  async render({
    documents,
    output: { path, filename },
  }: {
    documents: [Document, ...Document[]];
    output: { path: string; filename: `${string}.tar.gz` };
  }): Promise<void> {
    const storage = FsStorageProvider.create();

    const pagesPath = join(path, basename(filename, ".tar.gz"));

    const files: Record<string, ArrayBuffer> = {};

    for (const { html, filename: pageFilename } of documents) {
      // We render to storage to not overload the memory. Number of documents to be print
      // has/is capped by workers.
      await this.#generator.render({ html, output: { path: pagesPath, filename: pageFilename } });

      const { stream } = await storage.get({ key: join(pagesPath, pageFilename) });

      files[pageFilename] = await new Response(stream).arrayBuffer();
    }

    const archive = new Bun.Archive(files, { compress: "gzip" });

    await storage.put({ key: join(path, filename), body: await archive.bytes() });
  }
}
