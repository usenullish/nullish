import { CreateInvitationService } from "@usenullish/nullish-engine/core";
import {
  ApiSchema,
  CommonSchema,
  encodeInvitationResponse,
  ErrorCode,
} from "@usenullish/nullish-schema/server";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { definePostRoute } from "./_factories/crud-route-config";
import type { DefineOpenAPIHandler, Response201 } from "../types/openapi";
import { errorResponse, toApiError } from "../_errors";
import { DAILY_RATE_LIMITS, userDailyRateLimitMiddleware } from "../middlewares/rate-limit";

const createRoute = definePostRoute({
  spec: { tag: "Invitations" },
  path: "/organizations/{parentId}/invitations",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
    body: { schema: ApiSchema.InvitationsCreate.CreateInvitationRequestSchema },
  },
  response: {
    body: { schema: ApiSchema.InvitationsCreate.CreateInvitationResponseSchema },
    description:
      "Invite a person by email with a role. Only admins invite. The token is returned once, to share as a link, and expires after 7 days.",
  },
});

type CreateRoute = typeof createRoute;

@ResourceProvider
export class InvitationsCreateHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [createRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): InvitationsCreateHandlers {
    return new this(args);
  }

  override useCustomMiddleware() {
    this.app.on(
      "POST",
      this._toHonoPath(createRoute.path),
      userDailyRateLimitMiddleware({ limit: DAILY_RATE_LIMITS.invitationsCreate }),
    );
  }

  override register(): void {
    this.registerRoute({ route: createRoute, handler: this.#defineCreate });
  }

  #defineCreate: DefineOpenAPIHandler<CreateRoute> = async (context) => {
    const {
      req,
      var: {
        db: { connection },
        workers: { mail },
        caller,
      },
    } = context;

    // TODO: refactor common pattern. Maybe a middleware?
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

    const { language, ...invitation } = req.valid("json");

    const result = await CreateInvitationService.create({
      db: connection,
      userId: caller.userId,
      organizationId: parentId,
      mail,
    }).create({ invitation, language });

    if (result.status === "error") {
      console.error(result.err);
      return errorResponse({
        context,
        ...toApiError({
          err: result.err,
          fallback: "Failed to create invitation",
        }),
      });
    }

    const build = (): Response201<CreateRoute> => ({
      ...result.result,
      invitation: encodeInvitationResponse(result.result.invitation),
    });

    return context.json(build(), 201);
  };
}
