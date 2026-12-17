import { JobFactory } from "./_job";
import type { Common } from "@usenullish/nullish-schema/primitives";
import {
  type Jobs,
  JobsSchema,
  PdfSalaryCertificatesOutput,
  StoragePath,
  TriggeredJobKey,
} from "@usenullish/nullish-schema/jobs";
import type { JobArgs } from "../_types";
import { PdfSalaryCertificatesWorker } from "./workers/pdf-salary-certificates/worker";
import { withDbContext } from "../_db";
import { TriggeredJob } from "./_job.triggered";
import { PdfArchiveGenerator } from "./workers/_services/pdf-archive-generator";
import { PdfGenerator } from "./workers/_services/pdf-generator";
import { assertArrayAtLeastOne } from "@usenullish/nullish-common";
import { renderHtmlTemplate } from "@usenullish/nullish-templates";
import { join } from "node:path";

const PdfSalaryCertificatesJobPayloadSchema =
  JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesPayloadSchema;
const PdfSalaryCertificatesJobResultSchema =
  JobsSchema.PdfSalaryCertificatesSchema.PdfSalaryCertificatesResultSchema;

@JobFactory
export class PdfSalaryCertificatesJob extends TriggeredJob<
  typeof PdfSalaryCertificatesJobPayloadSchema,
  typeof PdfSalaryCertificatesJobResultSchema
> {
  protected constructor(args: JobArgs) {
    super({
      ...args,
      key: TriggeredJobKey.PdfSalaryCertificates,
      payloadSchema: PdfSalaryCertificatesJobPayloadSchema,
      resultSchema: PdfSalaryCertificatesJobResultSchema,
    });
  }

  static async start({
    dbUrl,
  }: {
    dbUrl: Common["PostgresUrl"];
  }): Promise<PdfSalaryCertificatesJob> {
    return new this({ dbUrl });
  }

  protected override async worker({
    payload,
  }: {
    payload: Jobs["PdfSalaryCertificates"]["Payload"];
  }): Promise<Jobs["PdfSalaryCertificates"]["Result"]> {
    const worker = PdfSalaryCertificatesWorker.create({ payload });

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

    const path = join(StoragePath.SalaryCertificates, payload.organizationId);

    if (payload.output === PdfSalaryCertificatesOutput.Joined) {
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
