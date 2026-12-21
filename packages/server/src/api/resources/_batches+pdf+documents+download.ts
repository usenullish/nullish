import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { ApiSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { StorageBatchPdfService } from "@usenullish/nullish-engine/payroll";
import { PdfOutput } from "@usenullish/nullish-schema/jobs";
import { defineDownloadRoute } from "./_factories/download-route-config";
import { errorResponse } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const route = {
  path: "/payroll/batches/{parentId}/pdf/documents/{output}/{id}/download",
  spec: { tag: "Payroll" },
} as const;

const getDownloadRoute = defineDownloadRoute({
  ...route,
  request: {
    params: {
      schema: ApiSchema.BatchesPdf.DownloadPdfPayslipsParamsSchema,
    },
  },
  response: {
    description: "Download the generated payslips, one PDF (joined) or an archive of PDFs (split)",
  },
});

type GetDownloadRoute = typeof getDownloadRoute;

@ResourceProvider
export class BatchesPdfDocumentsDownloadHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [route.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchesPdfDocumentsDownloadHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: getDownloadRoute, handler: this.#downloadPayslips });
  }

  #downloadPayslips = withRest<GetDownloadRoute>(
    withPermission<GetDownloadRoute>(async ({ context, caller }) => {
      const {
        req,
        var: {
          db: { connection },
          workers: { storage },
        },
      } = context;

      const parentId = req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const id = req.param("id");

      if (isInvalidUuid(id)) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const outputResult =
        ApiSchema.BatchesPdf.DownloadPdfPayslipsParamsSchema.shape.output.safeParse(
          req.param("output"),
        );

      if (!outputResult.success) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const { data: output } = outputResult;

      const result = await StorageBatchPdfService.create({
        db: connection,
        storage,
        userId: caller.userId,
        batchId: parentId,
      }).stream({ documentId: id, output });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          error: "Document not found",
          code: ErrorCode.NOT_FOUND,
          status: 404,
        });
      }

      const { stream } = result.result;

      const filename = `payslips-${parentId}`;

      if (output === PdfOutput.Joined) {
        context.header("Content-Type", "application/pdf");
        context.header("Content-Disposition", `inline; filename="${filename}.pdf"`);
      } else {
        context.header("Content-Type", "application/gzip");
        context.header("Content-Disposition", `attachment; filename="${filename}.tar.gz"`);
      }

      return context.body(stream, 200);
    }),
  );
}
