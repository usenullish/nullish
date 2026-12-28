import { encodeWithCodecs, isInvalidUuid, isNullish } from "@usenullish/nullish-common";
import { type Api, ApiSchema, CommonSchema, ErrorCode } from "@usenullish/nullish-schema/server";
import { getBunServer } from "hono/bun";
import { streamSSE } from "hono/streaming";
import { errorResponse, toApiError } from "../_errors";
import { eventsUsageLimitMiddleware } from "../middlewares/events-usage";
import type { OpenAPIHandlerContext } from "../types/openapi";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineGetStreamRoute } from "./_factories/stream-route-config";

const { ConnectedEventSchema } = ApiSchema.OrganizationsEvents;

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

  override useCustomMiddleware() {
    this.app.use(this._toHonoPath(eventsRoute.path), eventsUsageLimitMiddleware);
  }

  override register(): void {
    this.registerRoute({ route: eventsRoute, handler: this.#events });
  }

  #events = async (context: OpenAPIHandlerContext<EventsRoute>) => {
    const {
      req,
      var: {
        workers: {
          events: { organizations: organizationEvents },
        },
        usage,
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

    if (isNullish(usage) || usage.type !== "events") {
      console.error("Cannot stream the events: no usage reserved");
      return errorResponse({
        context,
        error: "Internal server error",
        code: ErrorCode.UNEXPECTED,
        status: 500,
      });
    }

    const { userId } = caller;
    const { reservation } = usage;

    const organizationId = req.param("parentId");

    if (isInvalidUuid(organizationId)) {
      return errorResponse({
        context,
        error: "Bad Request",
        code: ErrorCode.VALIDATION,
        status: 400,
      });
    }

    const streamId = crypto.randomUUID();

    const joined = await organizationEvents.join({
      channel: organizationId,
      userId,
    });

    if (joined.status === "error") {
      console.error(joined.err);
      return errorResponse({
        context,
        ...toApiError({ err: joined.err, fallback: "Internal server error" }),
      });
    }

    const { result: events } = joined;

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
        // Let the browser know the stream is open and provide an ID
        // for messages deduplication, that way we can avoid unnecessary reload
        // on the client side.
        const streamConnected = async () => {
          await stream.writeSSE({
            event: ConnectedEventSchema.shape.type.value,
            data: JSON.stringify(
              encodeWithCodecs({
                schema: ApiSchema.OrganizationsEvents.OrganizationEventSchema,
                value: { type: ConnectedEventSchema.shape.type.value, streamId },
              }),
            ),
          });
        };

        await streamConnected();

        // TODO: maybe we can have another event to close listener when memberships are removed
        // The membership is not checked again, it would cost a query per open stream for each change.
        // A user removed from the organization meanwhile can still get the event until the stream closes,
        // but it contains no data and fetching the data again fails.
        const streamMessages = async (
          $event: Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"],
        ) => {
          await stream.writeSSE({
            event: $event.type,
            data: JSON.stringify(
              encodeWithCodecs({
                schema: ApiSchema.OrganizationsEvents.OrganizationEventSchema,
                value: $event,
              }),
            ),
          });
        };

        for await (const $event of events.stream({ signal: controller.signal })) {
          await streamMessages($event);
        }
      } finally {
        clearInterval(heartbeat);
        clearTimeout(maxDuration);

        // Release only once the stream has ended. On error, the limiter middleware releases it.
        reservation.release();
      }
    });
  };
}
