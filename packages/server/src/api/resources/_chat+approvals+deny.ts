import { isInvalidUuid } from "@usenullish/nullish-common";
import { DbApprovals } from "@usenullish/nullish-engine/chat";
import { ApprovalStatus } from "@usenullish/nullish-schema/db";
import {
  ApiSchema,
  CommonSchema,
  encodeAuditFieldsResponse,
  ErrorCode,
} from "@usenullish/nullish-schema/server";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineActionWithRequestBodyRoute } from "./_factories/action-route-config";
import type { OpenAPIHandlerContext, Response200 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";

const actionRoute = defineActionWithRequestBodyRoute({
  path: "/chat/approvals/{parentId}/deny",
  spec: { tag: "Chat" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: {
      schema: ApiSchema.ApprovalsDeny.DenyApprovalRequestSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.ApprovalsDeny.DenyApprovalResponseSchema },
    description: "Deny the changes requested by the assistant, which cannot be undone",
  },
});

type ActionRoute = typeof actionRoute;

@ResourceProvider
export class ApprovalsDenyHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [actionRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ApprovalsDenyHandlers {
    return new this(args);
  }

  override register(): void {
    this.app.openapi(actionRoute, this.#defineDeny);
  }

  #defineDeny = async (context: OpenAPIHandlerContext<ActionRoute>) => {
    const {
      req,
      var: {
        db: { connection },
        caller,
      },
    } = context;

    if (caller?.type !== "user") {
      return errorResponse({
        context,
        error: "Unauthorized",
        code: ErrorCode.UNAUTHORIZED,
        status: 401,
      });
    }

    const parentId = req.param("parentId");

    if (isInvalidUuid(parentId)) {
      return errorResponse({
        context,
        error: "Bad Request",
        code: ErrorCode.VALIDATION,
        status: 400,
      });
    }

    const { version } = req.valid("json");

    const result = await DbApprovals.create({ db: connection, userId: caller.userId }).update({
      pKey: parentId,
      values: { status: ApprovalStatus.DENIED, version },
    });

    if (result.status === "error") {
      console.error(result.err);
      return errorResponse({
        context,
        ...toApiError({
          err: result.err,
          fallback: "Failed to deny approval",
        }),
      });
    }

    const build = (): Response200<ActionRoute> => ({
      approval: encodeAuditFieldsResponse(result.result),
    });

    return context.json(build(), 200);
  };
}
