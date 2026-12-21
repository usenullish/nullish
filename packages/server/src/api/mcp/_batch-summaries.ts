import { DbBatchSummaries, DbCollectionBatchSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsBatchSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsBatchSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListBatchSummaries();
    this.#registerGetBatchSummary();
  }

  override registerWriteTools() {}

  #registerListBatchSummaries() {
    this.registerTool({
      title: "list_batch_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the payroll batches of an organization with the count of their payslips, the drafts among them and their gross in the base currency, each payslip converted at its own exchange rate. Filter by status (draft, issued or paid) and by year, e.g. 2026.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.BatchSummaries.GetBatchSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchSummaries.GetBatchSummariesResponseSchema),
      fn: async ({ organizationId, query, filters }) => {
        const result = await DbCollectionBatchSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.BatchSummaries.GetBatchSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetBatchSummary() {
    this.registerTool({
      title: "get_batch_summary",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns a payroll batch by its ID with the count of its payslips, the drafts among them and their gross in the base currency.",
      inputSchema: z.strictObject({
        id: ApiSchema.Batches.BatchResponseSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchSummaries.GetBatchSummaryResponseSchema),
      fn: async ({ id }) => {
        const result = await DbBatchSummaries.create(this._args).find({ pKey: id });

        return this.mapResult(result, (batchSummary) => ({
          batchSummary: nonNullish(batchSummary)
            ? encodeWithCodecs({
                schema: ApiSchema.BatchSummaries.BatchSummarySchema,
                value: batchSummary,
              })
            : batchSummary,
        }));
      },
    });
  }
}
