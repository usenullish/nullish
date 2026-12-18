import { JobsSalaryCertificatesPdfService } from "@usenullish/nullish-engine/payroll";
import type { DbStoreInitArgs } from "@usenullish/nullish-engine";
import type { TriggerJobs } from "@usenullish/nullish-schema/jobs";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { PDF_SALARY_CERTIFICATES_MAX } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { WRITE_TOOL, READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SalaryCertificatesPdfArgs = DbStoreInitArgs & { jobs: TriggerJobs };

export class McpToolsSalaryCertificatesPdf extends McpTools<SalaryCertificatesPdfArgs> {
  private constructor(args: McpToolsInitArgs<SalaryCertificatesPdfArgs>) {
    super(args);
  }

  static create(args: McpToolsInitArgs<SalaryCertificatesPdfArgs>): McpToolsSalaryCertificatesPdf {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetSalaryCertificatesPdfJob();
  }

  override registerWriteTools() {
    this.#registerGenerateSalaryCertificatesPdf();
  }

  #registerGenerateSalaryCertificatesPdf() {
    this.registerTool({
      title: "generate_salary_certificates_pdf",
      annotations: WRITE_TOOL,
      description: `Queues the PDF of the salary certificates of a year of up to ${PDF_SALARY_CERTIFICATES_MAX} employees of an organization. The contact must be one of the organization with a phone number, see list_organization_contacts. Returns a job whose state can be followed with get_salary_certificates_pdf_job.`,
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.SalaryCertificatesPdf.GeneratePdfSalaryCertificatesRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesResponseSchema,
      ),
      fn: async ({ organizationId, values }) => {
        const result = await JobsSalaryCertificatesPdfService.create({
          ...this._args,
          organizationId,
        }).generatePdf(values);

        return this.mapResult(result, (job) => ({ status: "queued" as const, ...job }));
      },
    });
  }

  #registerGetSalaryCertificatesPdfJob() {
    this.registerTool({
      title: "get_salary_certificates_pdf_job",
      annotations: READ_ONLY_TOOL,
      description: "Returns the state of a job printing salary certificates of an organization.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        jobId: CommonSchema.Params.RouteIdParamsSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesJobStateResponseSchema,
      ),
      fn: async ({ organizationId, jobId }) => {
        return await JobsSalaryCertificatesPdfService.create({
          ...this._args,
          organizationId,
        }).jobState({ jobId });
      },
    });
  }
}
