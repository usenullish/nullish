import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid, encodeWithCodecs } from "@usenullish/nullish-common";
import { ChangeIndividualContributionAmountService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/individual-contribution-amounts/{parentId}/change",
  spec: { tag: "IndividualContributionAmounts" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema:
        ApiSchema.IndividualContributionAmountsChange
          .ChangeIndividualContributionAmountRequestSchema,
    },
  },
  response: {
    body: {
      schema:
        ApiSchema.IndividualContributionAmountsChange
          .ChangeIndividualContributionAmountResponseSchema,
    },
    description: "IndividualContributionAmount changed",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class IndividualContributionAmountsChangeHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): IndividualContributionAmountsChangeHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: actionRoute, handler: this.#defineChange });
  }

  #defineChange = withRest<ActionRoute>(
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

      const result = await ChangeIndividualContributionAmountService.create({
        db: connection,
        userId: caller.userId,
        individualContributionAmountId: parentId,
      }).change({ values });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to change individual contribution amount",
          }),
        });
      }

      const { result: amount } = result;

      const build = (): Response200<ActionRoute> => ({
        amount: encodeWithCodecs({
          schema:
            ApiSchema.IndividualContributionAmounts.IndividualContributionAmountResponseSchema,
          value: amount,
        }),
      });

      return context.json(build(), 200);
    }),
  );
}
