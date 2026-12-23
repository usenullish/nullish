import { createMiddleware } from "hono/factory";
import type { ApiEnv } from "../types/api";

export const loadEventsMiddleware = (events: ApiEnv["Variables"]["events"]) =>
  createMiddleware<ApiEnv>(async (context, next) => {
    context.set("events", events);
    await next();
  });
