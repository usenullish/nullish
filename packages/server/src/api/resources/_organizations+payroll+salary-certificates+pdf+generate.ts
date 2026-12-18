import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { JobsSalaryCertificatesPdfService } from "@usenullish/nullish-engine/payroll";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";
import { RATE_LIMITS, userRateLimitMiddleware } from "../middlewares/rate-limit";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/organizations/{parentId}/payroll/salary-certificates/pdf/generate",
  spec: { tag: "Payroll" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.SalaryCertificatesPdf.GeneratePdfSalaryCertificatesRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.SalaryCertificatesPdf.PdfSalaryCertificatesResponseSchema },
    description: "PDF generation queued for the salary certificates",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class SalaryCertificatesPdfGenerateHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificatesPdfGenerateHandlers {
    return new this(args);
  }

  override useCustomMiddleware() {
    this.app.use(
      this._toHonoPath(actionRoute.path),
      userRateLimitMiddleware({ limit: RATE_LIMITS.pdfGenerate }),
    );
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#definePdfGenerate });
  }

  #definePdfGenerate = withRest<ActionRoute>(
    withPermission<ActionRoute>(async ({ context, caller }) => {
      const {
        req,
        var: {
          db: { connection },
          workers: { jobs },
        },
      } = context;

      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return errorResponse({
          context,
          error: "Bad Request",
          code: ErrorCode.VALIDATION,
          status: 400,
        });
      }

      const result = await JobsSalaryCertificatesPdfService.create({
        db: connection,
        jobs,
        userId: caller.userId,
        organizationId: parentId,
      }).generatePdf(req.valid("json"));

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to generate PDF for the salary certificates",
          }),
        });
      }

      const build = (): Response200<ActionRoute> => {
        return { status: "queued", ...result.result };
      };

      return context.json(build(), 200);
    }),
  );
}
