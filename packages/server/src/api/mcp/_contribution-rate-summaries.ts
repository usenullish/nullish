import { DbCollectionContributionRateSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsContributionRateSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsContributionRateSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListContributionRateSummaries();
  }

  override registerWriteTools() {}

  #registerListContributionRateSummaries() {
    this.registerTool({
      title: "list_contribution_rate_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the payroll contribution rates of an organization, paginated: the ones set by law (type statutory, e.g. the AHV/IV/EO) and the ones of its contracts with its fund and insurers (type organization, e.g. the FAK, the accident or the sickness insurance) and the admin costs its fund charges on the ones set by law (type admin_cost, e.g. the AHV admin costs). Filter by contribution, or with endsFrom to keep only the rates not ended on that date, including the ones starting later.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters:
          ApiSchema.ContributionRateSummaries.GetContributionRateSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(
        ApiSchema.ContributionRateSummaries.GetContributionRateSummariesResponseSchema,
      ),
      fn: async ({ organizationId, query, filters }) => {
        const result = await DbCollectionContributionRateSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list({ ...query, filters });

        return this.mapResult(result, (summaries) =>
          encodeWithCodecs({
            schema: ApiSchema.ContributionRateSummaries.GetContributionRateSummariesResponseSchema,
            value: summaries,
          }),
        );
      },
    });
  }
}
