import { DbCollectionWageTypeSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsWageTypeSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsWageTypeSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListWageTypeSummaries();
  }

  override registerWriteTools() {}

  #registerListWageTypeSummaries() {
    this.registerTool({
      title: "list_wage_type_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the wage types of an organization (Lohnarten): each says whether it adds to or deducts from the salary, the account it is booked on, whether it counts in the gross salary, its box of the salary certificate, the contributions it is subject to (social_security, accident_insurance, sickness_insurance), and the recurrences its wages can be paid with (monthly, yearly, one_time). systemPurpose is set for the wage types the payroll books the employees' contributions on, null for the others. A wage type without a name is a seeded one, named after its code. Filter by kind (earning or deduction), or search the code and the name.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.WageTypeSummaries.GetWageTypeSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.WageTypeSummaries.GetWageTypeSummariesResponseSchema),
      fn: async ({ organizationId, query, filters }) => {
        const result = await DbCollectionWageTypeSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.WageTypeSummaries.GetWageTypeSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
