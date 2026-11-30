import { DbCollectionClientSummaries } from "@usenullish/nullish-engine/billing";
import {
  ApiSchema,
  CommonSchema,
  encodeClientSummaryResponse,
} from "@usenullish/nullish-schema/server";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsClientSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsClientSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListClientSummaries();
  }

  override registerWriteTools() {}

  #registerListClientSummaries() {
    this.registerTool({
      title: "list_client_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the clients of an organization with their billing settings, null when a client has none.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.ClientSummaries.GetClientSummariesResponseSchema),
      fn: async ({ organizationId, query }) => {
        const result = await DbCollectionClientSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list(query);

        return this.mapResult(result, ({ data: clientSummaries, pagination }) => ({
          data: clientSummaries.map(encodeClientSummaryResponse),
          pagination,
        }));
      },
    });
  }
}
