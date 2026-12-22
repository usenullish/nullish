import { createMiddleware } from "hono/factory";
import type { StreamOrganizationEvents } from "@usenullish/nullish-schema/events";
import type { ApiEnv } from "../types/api";

export const loadEventsMiddleware = ({
  organizations,
}: {
  organizations: StreamOrganizationEvents;
}) =>
  createMiddleware<ApiEnv>(async (context, next) => {
    context.set("events", { organizations });
    await next();
  });
