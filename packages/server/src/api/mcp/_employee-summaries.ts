import { DbCollectionEmployeeSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsEmployeeSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsEmployeeSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListEmployeeSummaries();
  }

  override registerWriteTools() {}

  #registerListEmployeeSummaries() {
    this.registerTool({
      title: "list_employee_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the employees of an organization with their employments, the latest first, their current position and their salary certificates, the latest year first. An employment without an end date, or ending in the future, is the current one. Search the last name, the first name and the AHV number.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.EmployeeSummaries.GetEmployeeSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.EmployeeSummaries.GetEmployeeSummariesResponseSchema),
      fn: async ({ organizationId, query, filters }) => {
        const result = await DbCollectionEmployeeSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.EmployeeSummaries.GetEmployeeSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
