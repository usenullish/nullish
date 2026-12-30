import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { JobsBatchDraftService } from "@usenullish/nullish-engine/payroll";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";
import { RATE_LIMITS, userRateLimitMiddleware } from "../middlewares/rate-limit";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/batches/{parentId}/drafts/missing",
  spec: { tag: "Payroll" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema: ApiSchema.BatchesDrafts.DraftPayslipsRequestSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.BatchesDrafts.DraftPayslipsResponseSchema },
    description:
      "Drafting of the missing payslips of the batch queued, or rejected with the currencies missing an exchange rate",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class BatchesDraftsMissingHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): BatchesDraftsMissingHandlers {
    return new this(args);
  }

  override useCustomMiddleware() {
    this.app.use(
      this._toHonoPath(actionRoute.path),
      userRateLimitMiddleware({ limit: RATE_LIMITS.payslipsDraft }),
    );
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineAddMissing });
  }

  #defineAddMissing = withRest<ActionRoute>(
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

      const { exchangeRates } = req.valid("json");

      const result = await JobsBatchDraftService.create({
        db: connection,
        jobs,
        userId: caller.userId,
        batchId: parentId,
      }).addMissing({ exchangeRates });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to draft the missing payslips",
          }),
        });
      }

      const build = (): Response200<ActionRoute> => {
        return result.result;
      };

      return context.json(build(), 200);
    }),
  );
}
