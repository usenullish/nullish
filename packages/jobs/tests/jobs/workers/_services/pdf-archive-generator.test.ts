import { afterAll, describe, expect, test } from "bun:test";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { envDataDir } from "@usenullish/nullish-env";
import { PdfArchiveGenerator } from "../../../../src/jobs/workers/_services/pdf-archive-generator";
import { PdfGenerator } from "../../../../src/jobs/workers/_services/pdf-generator";

const PATH = "test-pdf-archive-generator";

const readArchive = async (filename: string): Promise<Map<string, File>> => {
  const bytes = await Bun.file(join(envDataDir(), PATH, filename)).bytes();
  return await new Bun.Archive(bytes).files();
};

describe("PdfArchiveGenerator", () => {
  afterAll(async () => {
    await PdfGenerator.close();
    await rm(join(envDataDir(), PATH), { recursive: true, force: true });
  });

  describe("render", () => {
    test("writes an archive of the PDFs named after their filename", async () => {
      const generator = await PdfArchiveGenerator.create();
      const name = crypto.randomUUID();

      await generator.render({
        documents: [
          { html: "<html><body>First</body></html>", filename: "first.pdf" },
          { html: "<html><body>Second</body></html>", filename: "second.pdf" },
        ],
        output: { path: PATH, filename: `${name}.tar.gz` },
      });

      const files = await readArchive(`${name}.tar.gz`);

      expect([...files.keys()].toSorted()).toEqual(["first.pdf", "second.pdf"]);
    }, 30000);

    test("archives valid PDF files", async () => {
      const generator = await PdfArchiveGenerator.create();
      const name = crypto.randomUUID();

      await generator.render({
        documents: [{ html: "<html><body>Only</body></html>", filename: "only.pdf" }],
        output: { path: PATH, filename: `${name}.tar.gz` },
      });

      const files = await readArchive(`${name}.tar.gz`);
      const bytes = await files.get("only.pdf")?.bytes();

      expect(bytes?.byteLength).toBeGreaterThan(0);
      expect(new TextDecoder().decode(bytes?.slice(0, 5))).toBe("%PDF-");
    }, 15000);

    test("writes the PDFs to a folder named after the archive", async () => {
      const generator = await PdfArchiveGenerator.create();
      const name = crypto.randomUUID();

      await generator.render({
        documents: [{ html: "<html><body>Page</body></html>", filename: "page.pdf" }],
        output: { path: PATH, filename: `${name}.tar.gz` },
      });

      expect(await Bun.file(join(envDataDir(), PATH, name, "page.pdf")).exists()).toBeTrue();
    }, 15000);
  });
});
