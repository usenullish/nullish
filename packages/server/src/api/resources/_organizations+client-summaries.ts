import { DbCollectionClientSummaries } from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  encodeClientSummaryResponse,
} from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
import { isInvalidUuid } from "@usenullish/nullish-common";
import { Resource, type ResourceArgs, ResourceProvider } from "./_factories/resource";
import { defineListRoute } from "./_factories/crud-route-config";
import { _defineListHandler } from "../handlers/_list";

type SelectClientSummaries = Composites["ClientSummaries"]["Select"];

const listRoute = defineListRoute({
  spec: { tag: "Client summaries" },
  path: "/organizations/{parentId}/billing/client-summaries",
  request: {
    params: {
      schema: CommonSchema.Params.RouteParentIdParamsSchema,
    },
  },
  response: {
    body: { schema: ApiSchema.ClientSummaries.GetClientSummariesResponseSchema },
    description: "Retrieve a list of clients with their billing settings",
  },
});

type ListRoute = typeof listRoute;

@ResourceProvider
export class ClientSummariesHandlers extends Resource {
  private constructor(args: Omit<ResourceArgs, "paths">) {
    super({ paths: [listRoute.path], ...args });
  }

  static create(args: Omit<ResourceArgs, "paths">): ClientSummariesHandlers {
    return new this(args);
  }

  override register(): void {
    this.registerRoute({ route: listRoute, handler: this.#list });
  }

  readonly #list = _defineListHandler<ListRoute, SelectClientSummaries>({
    query: async ({ db, userId, context, pagination, sort }) => {
      const parentId = context.req.param("parentId");

      if (isInvalidUuid(parentId)) {
        return { status: "error", err: new Error("Bad Request") };
      }

      return await DbCollectionClientSummaries.create({
        db,
        userId,
        foreignKeyId: parentId,
      }).list({ pagination, sort });
    },
    resourceKey: "clientSummaries",
    build: ({ result: { data: clientSummaries, pagination } }) => ({
      data: clientSummaries.map(encodeClientSummaryResponse),
      pagination,
    }),
  });
}
