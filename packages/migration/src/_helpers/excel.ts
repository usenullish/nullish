import { ZipBuffer } from "node:zlib";
import { readSheet, type SheetData } from "read-excel-file/node";

// TODO: Not in @types/node yet
// @see https://bun.com/docs/runtime/nodejs-compat#node-zlib
declare module "node:zlib" {
  export class ZipBuffer {
    constructor(buffer: Uint8Array);
    entries(): IterableIterator<
      [string, { content(options: { maxSize: number }): Promise<Uint8Array<ArrayBuffer>> }]
    >;
  }
}

const DECOMPRESSED_MAX_SIZE = 20 * 1024 * 1024; // 20Mb
const CELL_POSITION = /^(A?[A-Z])?\d{1,5}$/; // A1 to AZ99999

export const readExcel = async (bytes: Uint8Array): Promise<SheetData> => {
  const files: Record<string, Uint8Array<ArrayBuffer>> = {};
  let remaining = DECOMPRESSED_MAX_SIZE;

  for (const [name, entry] of new ZipBuffer(bytes).entries()) {
    const content = await entry.content({ maxSize: remaining });

    const xml = new TextDecoder().decode(content);

    if (xml.includes("sheetData")) {
      assertCellPositions(xml);
    }

    remaining -= content.length;
    files[name] = content;
  }

  const checked = await new Bun.Archive(files, { format: "zip" }).bytes();

  return await readSheet(Buffer.from(checked));
};

const assertCellPositions = (sheet: string) => {
  for (const [, position = ""] of sheet.matchAll(/\br\s*=\s*["']([^"']*)/g)) {
    if (!CELL_POSITION.test(position)) {
      throw new Error("The Excel file has a cell too far away.");
    }
  }
};
