import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import {
  type Jobs,
  JobsSchema,
  PdfPayslipsOutput,
  StoragePath,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { PdfPayslipsWorker } from "./workers/pdf-payslips/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";
import { PdfArchiveGenerator } from "./workers/_services/pdf-archive-generator";
import { PdfGenerator } from "./workers/_services/pdf-generator";
import { assertArrayAtLeastOne } from "@usenullish/nullish-common";
import { renderHtmlTemplate } from "@usenullish/nullish-templates";
import { join } from "node:path";

const PdfPayslipsJobPayloadSchema = JobsSchema.PdfPayslipsSchema.PdfPayslipsPayloadSchema;
const PdfPayslipsJobResultSchema = JobsSchema.PdfPayslipsSchema.PdfPayslipsResultSchema;

@JobFactory
export class PdfPayslipsJob extends TriggeredJob<
  typeof PdfPayslipsJobPayloadSchema,
  typeof PdfPayslipsJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.PdfPayslips,
      payloadSchema: PdfPayslipsJobPayloadSchema,
      resultSchema: PdfPayslipsJobResultSchema,
    });
  }

  static async start({ dbUrl }: { dbUrl: Common["PostgresUrl"] }): Promise<PdfPayslipsJob> {
    return new this({ dbUrl });
  }

  // TODO: the logic is similar to pdf-salary-certificates so we should likely have a look if
  // we cannot refactor to avoid duplicates
  protected override async worker({
    payload,
  }: {
    payload: Jobs["PdfPayslips"]["Payload"];
  }): Promise<Jobs["PdfPayslips"]["Result"]> {
    const worker = PdfPayslipsWorker.create({ payload });

    const prepareResult = await withDbContext(
      async (dbContext) => await worker.prepare({ dbContext }),
    );

    if (prepareResult.status === "error") {
      throw prepareResult.err;
    }

    const { html, data } = prepareResult.result;

    const documents = await Promise.all(
      data.map(async ({ filename, data }) => ({
        filename,
        html: await renderHtmlTemplate({ template: html, data }),
      })),
    );

    assertArrayAtLeastOne(documents);

    const documentId = crypto.randomUUID();

    const path = join(StoragePath.Payslips, payload.batchId);

    if (payload.output === PdfPayslipsOutput.Joined) {
      const [document] = documents;

      const generator = await PdfGenerator.create();
      await generator.render({
        html: document.html,
        output: { path, filename: `${documentId}.pdf` },
      });

      return { documentId };
    }

    const generator = await PdfArchiveGenerator.create();
    await generator.render({ documents, output: { path, filename: `${documentId}.tar.gz` } });

    return { documentId };
  }
}
