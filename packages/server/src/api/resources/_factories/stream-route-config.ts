import { createRoute, z } from "@hono/zod-openapi";
import { CommonSchema } from "@usenullish/nullish-schema/server";
import { buildRouteErrorResponses } from "./_route-config";
import type { RouteArgs } from "./_route-config";

export interface StreamRouteArgs<RequestBodySchema extends z.ZodType> extends RouteArgs {
  request: { body: { schema: RequestBodySchema } };
  response: { description: string };
}

export interface GetStreamRouteArgs<
  RequestParamsSchema extends z.ZodObject<z.ZodRawShape>,
> extends RouteArgs {
  request: { params: { schema: RequestParamsSchema } };
  response: { description: string };
}

export function defineGetStreamRoute<RequestParamsSchema extends z.ZodObject<z.ZodRawShape>>({
  spec: { tag },
  path,
  request: {
    params: { schema: requestParamsSchema },
  },
  response: { description },
}: GetStreamRouteArgs<RequestParamsSchema>) {
  return createRoute({
    method: "get",
    path,
    tags: [tag],
    request: {
      params: requestParamsSchema,
    },
    responses: {
      200: {
        content: {
          "text/event-stream": {
            schema: z.string(),
          },
        },
        description,
      },
      ...buildRouteErrorResponses({ spec: { tag } }),
      404: {
        content: {
          "application/json": {
            schema: CommonSchema.Error.ErrorSchema,
          },
        },
        description: "Not Found",
      },
    },
  });
}

// TODO: rename to definePostStreamRoute
export function defineStreamRoute<RequestBodySchema extends z.ZodType>({
  spec: { tag },
  path,
  request: {
    body: { schema: requestBodySchema },
  },
  response: { description },
}: StreamRouteArgs<RequestBodySchema>) {
  return createRoute({
    method: "post",
    path,
    tags: [tag],
    request: {
      body: {
        content: {
          "application/json": {
            schema: requestBodySchema,
          },
        },
        required: true,
      },
    },
    responses: {
      200: {
        content: {
          "text/event-stream": {
            schema: z.string(),
          },
        },
        description,
      },
      ...buildRouteErrorResponses({ spec: { tag } }),
    },
  });
}
