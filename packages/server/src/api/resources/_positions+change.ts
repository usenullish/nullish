import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { isInvalidUuid, encodeWithCodecs } from "@usenullish/nullish-common";
import { ChangePositionService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { withRest } from "../guards/rest";
import { withPermission } from "../guards/permission";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/payroll/positions/{parentId}/change",
  spec: { tag: "Positions" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema: ApiSchema.PositionsChange.ChangePositionRequestSchema,
    },
  },
  response: {
    body: {
      schema: ApiSchema.PositionsChange.ChangePositionResponseSchema,
    },
    description: "Position changed",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class PositionsChangeHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): PositionsChangeHandlers {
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

      const result = await ChangePositionService.create({
        db: connection,
        userId: caller.userId,
        positionId: parentId,
      }).change({ values });

      if (result.status === "error") {
        console.error(result.err);
        return errorResponse({
          context,
          ...toApiError({
            err: result.err,
            fallback: "Failed to change position",
          }),
        });
      }

      const { result: position } = result;

      const build = (): Response200<ActionRoute> => ({
        position: encodeWithCodecs({
          schema: ApiSchema.Positions.PositionResponseSchema,
          value: position,
        }),
      });

      return context.json(build(), 200);
    }),
  );
}
