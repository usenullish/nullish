import { describe, expect, test } from "bun:test";
import { readExcel } from "../../src/_helpers/excel";

const CENTRAL_HEADER = Buffer.from([0x50, 0x4b, 0x01, 0x02]);

const toExcel = async ({
  padding = 0,
  files = {},
  rows = "",
}: { padding?: number; files?: Record<string, string>; rows?: string } = {}): Promise<Buffer> =>
  Buffer.from(
    await new Bun.Archive(
      {
        "xl/workbook.xml": `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="A" sheetId="1" r:id="rId1"/></sheets></workbook>`,
        "xl/_rels/workbook.xml.rels": `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
        ...files,
        "xl/worksheets/sheet1.xml": `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1"><v>42</v></c></row>${rows}</sheetData>${" ".repeat(padding)}</worksheet>`,
      },
      { format: "zip" },
    ).bytes(),
  );

const declareSheetSize = ({ bytes, size }: { bytes: Buffer; size: number }): Buffer => {
  const header = bytes.lastIndexOf(CENTRAL_HEADER);

  bytes.writeUInt32LE(size, header + 24);
  bytes.writeUInt32LE(size, bytes.readUInt32LE(header + 42) + 22);

  return bytes;
};

describe("readExcel", () => {
  test("reads the rows of a file", async () => {
    expect(await readExcel(await toExcel())).toEqual([[42]]);
  });

  test("refuses a small file whose sheet is larger than the maximum", async () => {
    const bytes = await toExcel({ padding: 21_000_000 });

    expect(bytes.length).toBeLessThan(500_000);
    await expect(readExcel(bytes)).rejects.toMatchObject({ code: "ERR_ZIP_ENTRY_TOO_LARGE" });
  });

  test("refuses a file whose contents add up to more than the maximum", async () => {
    const bytes = await toExcel({
      padding: 11_000_000,
      files: { "xl/styles.xml": " ".repeat(11_000_000) },
    });

    await expect(readExcel(bytes)).rejects.toMatchObject({ code: "ERR_ZIP_ENTRY_TOO_LARGE" });
  });

  test.each([
    ["more than it contains", 0, 500_000_000],
    ["less than it contains", 21_000_000, 10],
  ])("refuses a file declaring %s", async (_, padding, size) => {
    const bytes = declareSheetSize({ bytes: await toExcel({ padding }), size });

    await expect(readExcel(bytes)).rejects.toThrow();
  });

  test("reads a file with empty cells within the maximum", async () => {
    const rows = await readExcel(
      await toExcel({ rows: `<row r="1000"><c r="Z1000"><v>1</v></c></row>` }),
    );

    expect(rows).toHaveLength(1000);
    expect(rows.at(-1)?.at(-1)).toBe(1);
  });

  test.each([
    ["cell too far to the right", `<row r="2"><c r="BA2"><v>1</v></c></row>`],
    ["cell too far down", `<row r="100000"><c r="A100000"><v>1</v></c></row>`],
    ["row too far down without cells", `<row r="100000"></row>`],
    ["prefixed position", `<row><c x:r="ZZ10000"><v>1</v></c></row>`],
    ["position in single quotes", `<row><c r='ZZ10000'><v>1</v></c></row>`],
    ["position encoded", `<row><c r="&#90;Z10000"><v>1</v></c></row>`],
    ["position in another notation", `<row r="1e9"></row>`],
  ])("refuses a file with a %s", async (_, rows) => {
    await expect(readExcel(await toExcel({ rows }))).rejects.toThrow("too far away");
  });
});
