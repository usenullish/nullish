import { encodeWithCodecs, isInvalidUuid, isNullish } from "@usenullish/nullish-common";
import { DbOrganizations } from "@usenullish/nullish-engine/core";
import type { OrganizationStreamEvent } from "@usenullish/nullish-schema/events";
import { ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { getBunServer } from "hono/bun";
import { streamSSE } from "hono/streaming";
import { errorResponse, toApiError } from "../_errors";
import type { OpenAPIHandlerContext } from "../types/openapi";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetStreamRoute } from "./_factories/stream-route-config";
import { MAX_CHAT_DURATION_SECONDS } from "@usenullish/nullish-chat";

const IDLE_TIMEOUT_SECONDS = 60;
const MAX_DURATION_MS = 15 * 60 * 1000;

const eventsRoute = defineGetStreamRoute({
  path: "/organizations/{parentId}/events",
  spec: { tag: "Organizations" },
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    description:
      "Streams an event as server-sent events each time data of the organization changed, without the data",
  },
});

type EventsRoute = typeof eventsRoute;

@ResourceProvider
export class OrganizationsEventsHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [eventsRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): OrganizationsEventsHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: eventsRoute, handler: this.#events });
  }

  #events = async (context: OpenAPIHandlerContext<EventsRoute>) => {
    const {
      req,
      var: {
        db: { connection },
        events: { organizations },
        caller,
      },
    } = context;

    // TODO: extract withUser - similar pattern as chat
    if (caller?.type !== "user") {
      return errorResponse({
        context,
        error: "Unauthorized",
        code: ErrorCode.UNAUTHORIZED,
        status: 401,
      });
    }

    const { userId } = caller;

    const organizationId = req.param("parentId");

    if (isInvalidUuid(organizationId)) {
      return errorResponse({
        context,
        error: "Bad Request",
        code: ErrorCode.VALIDATION,
        status: 400,
      });
    }

    // Assert the user has the right to interact with the organization
    const found = await DbOrganizations.create({ db: connection, userId }).find({
      pKey: organizationId,
    });

    if (found.status === "error") {
      console.error(found.err);
      return errorResponse({
        context,
        ...toApiError({ err: found.err, fallback: "Internal server error" }),
      });
    }

    if (isNullish(found.result)) {
      return errorResponse({
        context,
        error: "Not Found",
        code: ErrorCode.NOT_FOUND,
        status: 404,
      });
    }

    // TODO: duplicate _chat
    const server = getBunServer<Bun.Server<undefined>>(context);
    server?.timeout(req.raw, IDLE_TIMEOUT_SECONDS);

    return streamSSE(context, async (stream) => {
      const controller = new AbortController();

      // Keep intermediaries (reverse proxies, load balancers) from closing during long pause.
      const heartbeat = setInterval(() => {
        stream.write(": keep-alive\n\n");
      }, 15_000);

      stream.onAbort(() => {
        controller.abort();
      });

      // TODO: to be reviewed
      const maxDuration = setTimeout(() => {
        controller.abort();
      }, MAX_DURATION_MS);

      try {
        // Let the browser know the stream is open right away.
        const streamConnected = async () => {
          await stream.writeSSE({
            event: "connected",
            data: JSON.stringify(
              encodeWithCodecs({
                schema: ApiSchema.OrganizationsEvents.OrganizationEventSchema,
                value: { type: "connected" },
              }),
            ),
          });
        };

        await streamConnected();

        // TODO: maybe we can have another event to close listener when memberships are removed
        // The membership is not checked again, it would cost a query per open stream for each change.
        // A user removed from the organization meanwhile can still get the event until the stream closes,
        // but it contains no data and fetching the data again fails.
        const streamMessages = async ($event: OrganizationStreamEvent) => {
          await stream.writeSSE({
            event: $event.type,
            data: JSON.stringify(
              encodeWithCodecs({
                schema: ApiSchema.OrganizationsEvents.OrganizationEventSchema,
                value: $event,
              }),
            ),
          });
        }

        for await (const $event of organizations.stream({
          organizationId,
          signal: controller.signal,
        })) {
          await streamMessages($event);
        }
      } finally {
        clearInterval(heartbeat);
        clearTimeout(maxDuration);
        // TODO: maybe organizations.close needed
      }
    });
  };
}
