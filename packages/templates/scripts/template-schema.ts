#!/usr/bin/env node

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import * as z from "zod";
import {
  InvoiceTemplateDataSchema,
  PayslipTemplateDataSchema,
  SalaryCertificateTemplateDataSchema,
} from "../src/documents/schemas";
import { mkdir } from "node:fs/promises";

const generateSchema = async ({
  schema,
  folder,
}: {
  schema: z.ZodType;
  folder: string;
}): Promise<void> => {
  const pathToOutput = join(process.cwd(), "tmp", folder, "schema.json");

  await mkdir(dirname(pathToOutput), { recursive: true });

  writeFileSync(pathToOutput, `${JSON.stringify(z.toJSONSchema(schema), null, 2)}\n`);
};

await generateSchema({ schema: InvoiceTemplateDataSchema, folder: "invoices" });
await generateSchema({
  schema: SalaryCertificateTemplateDataSchema,
  folder: "salary-certificates",
});
await generateSchema({
  schema: PayslipTemplateDataSchema,
  folder: "payslips",
});
