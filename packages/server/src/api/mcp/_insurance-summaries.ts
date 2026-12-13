import { DbCollectionInsuranceSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsInsuranceSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsInsuranceSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListInsuranceSummaries();
  }

  override registerWriteTools() {}

  #registerListInsuranceSummaries() {
    this.registerTool({
      title: "list_insurance_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the employments of an organization with their employee, the contributions (e.g. FAK, KTG with their code) the employment is insured in and its individual contribution amounts (e.g. BVG). Filter the employments and the amounts valid on a date with validOn, the employments insured or not insured in a contribution with insuredIn and notInsuredIn. Search the last name, the first name and the AHV number.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.InsuranceSummaries.GetInsuranceSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.InsuranceSummaries.GetInsuranceSummariesResponseSchema),
      fn: async ({ organizationId, query, filters }) => {
        const result = await DbCollectionInsuranceSummaries.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.InsuranceSummaries.GetInsuranceSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
