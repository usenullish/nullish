import { createMiddleware } from "hono/factory";
import { EventsLimiter, EventsReservationType } from "@usenullish/nullish-events";
import { ErrorCode } from "@usenullish/nullish-schema/server";
import type { ApiEnv } from "../types/api";
import { errorResponse } from "../_errors";

const limiter = EventsLimiter.create();

export const eventsLimitMiddleware = createMiddleware<ApiEnv>(async (context, next) => {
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

  context.set("limits", { events: reserved.reservation });

  await next();
});
