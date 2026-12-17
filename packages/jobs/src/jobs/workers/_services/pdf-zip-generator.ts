import { FsStorageProvider } from "@usenullish/nullish-storage/fs";
import { join, parse } from "node:path";
import { PdfGenerator } from "./pdf-generator";

interface Document {
  html: string;
  filename: `${string}.pdf`;
}

export class PdfZipGenerator {
  readonly #generator: PdfGenerator;

  private constructor({ generator }: { generator: PdfGenerator }) {
    this.#generator = generator;
  }

  static async create(): Promise<PdfZipGenerator> {
    return new this({ generator: await PdfGenerator.create() });
  }

  // Each PDF is written to the storage first, so that the browser never renders every page at once
  async render({
    documents,
    output: { path, filename },
  }: {
    documents: [Document, ...Document[]];
    output: { path: string; filename: `${string}.zip` };
  }): Promise<void> {
    const storage = FsStorageProvider.create();

    const pagesPath = join(path, parse(filename).name);

    const files: Record<string, Blob> = {};

    for (const { html, filename: pageFilename } of documents) {
      await this.#generator.render({ html, output: { path: pagesPath, filename: pageFilename } });

      const { stream } = await storage.get({ key: join(pagesPath, pageFilename) });

      files[pageFilename] = await new Response(stream).blob();
    }

    const archive = new Bun.Archive(files, { format: "zip" });

    await storage.put({ key: join(path, filename), body: await archive.bytes() });
  }
}
