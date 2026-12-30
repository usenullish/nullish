import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithoutRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { JobsBatchIssueService } from "@usenullish/nullish-engine/payroll";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";
import { RATE_LIMITS, userRateLimitMiddleware } from "../middlewares/rate-limit";

const actionRoute = defineActionWithoutRequestBodyRoute({
  path: "/payroll/batches/{parentId}/issue",
  spec: { tag: "Payroll" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.BatchesIssue.IssuePayslipsResponseSchema },
    description: "Issuing of the draft payslips of the batch queued",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class BatchesIssueHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchesIssueHandlers {
    return new this(args);
  }

  override useCustomMiddleware() {
    this.app.use(
      this._toHonoPath(actionRoute.path),
      userRateLimitMiddleware({ limit: RATE_LIMITS.payslipsIssue }),
    );
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineIssue });
  }

  #defineIssue = withRest<ActionRoute>(
    withPermission<ActionRoute>(async ({ context, caller }) => {
      const {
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

      const result = await JobsBatchIssueService.create({
        db: connection,
        jobs,
        userId: caller.userId,
        batchId: parentId,
      }).issue();

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to issue the payslips",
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
