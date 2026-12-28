import { createMiddleware } from "hono/factory";
import { EventsLimiter, EventsReservationType } from "@usenullish/nullish-events";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../types/api";
import { errorResponse } from "../_errors";

const limiter = EventsLimiter.create();

export const eventsUsageLimitMiddleware = createMiddleware<ApiEnv>(async (context, next) => {
  const {
    var: { caller },
  } = context;

  if (caller?.type !== "user") {
    return errorResponse({
      context,
      error: "Unauthorized",
      code: ErrorCode.UNAUTHORIZED,
      status: 401,
    });
  }

  const { userId } = caller;

  const reserved = limiter.reserve({ userId });

  if (reserved.type === EventsReservationType.LIMIT_REACHED) {
    return errorResponse({
      context,
      error: "Too many requests. Try again later.",
      code: ErrorCode.LIMITED,
      status: 429,
    });
  }

  const { reservation } = reserved;

  context.set("usage", { type: "events", reservation });

  await next();

  // The request can be refused before it reaches the resource, e.g. when its params
  // are invalid (zValidator). That is why we release the limiter on error.
  // Note: on success the stream is still open at this point. Releasing here would
  // stop counting it, so the resource releases it when the stream ends.
  if (!context.res.ok) {
    reservation.release();
  }
});
