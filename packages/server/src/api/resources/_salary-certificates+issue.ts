import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { encodeWithCodecs, isInvalidUuid } from "@usenullish/nullish-common";
import { IssueSalaryCertificateService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/salary-certificates/{parentId}/issue",
  spec: { tag: "Payroll" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.SalaryCertificatesIssue.IssueSalaryCertificateResponseSchema },
    description: "Salary certificate issued",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class SalaryCertificatesIssueHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): SalaryCertificatesIssueHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineIssue });
  }

  #defineIssue = withRest<ActionRoute>(
    withPermission<ActionRoute>(async ({ context, caller }) => {
      const {
        req,
        var: {
          db: { connection },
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

      const values = req.valid("json");

      const result = await IssueSalaryCertificateService.create({
        db: connection,
        userId: caller.userId,
        salaryCertificateId: parentId,
      }).issue({ values });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to issue salary certificate",
          }),
        });
      }

      const build = (): Response200<ActionRoute> => ({
        certificate: encodeWithCodecs({
          schema: ApiSchema.SalaryCertificateSummaries.SalaryCertificateResponseSchema,
          value: result.result,
        }),
      });

      return context.json(build(), 200);
    }),
  );
}
