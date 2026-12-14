import { DbCollectionPayslipLineContributionSummaries } from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsPayslipLineContributionSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipLineContributionSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListPayslipLineContributionSummaries();
  }

  override registerWriteTools() {}

  #registerListPayslipLineContributionSummaries() {
    this.registerTool({
      title: "list_payslip_line_contribution_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the lines and the contributions of a payslip. A line has a wage type (see list_wage_type_summaries), a quantity and a unit price, its id and amount as the employee share. A contribution has its type (statutory, organization, individual or admin cost), the contribution, the rate and the base when computed from a rate, and the id and amount of the employee share, deducted from the wage, and of the employer share, on top of it. Filter by type (line or contribution).",
      inputSchema: z.strictObject({
        payslipId: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters:
          ApiSchema.PayslipLineContributionSummaries.GetPayslipLineContributionSummariesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(
        ApiSchema.PayslipLineContributionSummaries
          .GetPayslipLineContributionSummariesResponseSchema,
      ),
      fn: async ({ payslipId, query, filters }) => {
        const result = await DbCollectionPayslipLineContributionSummaries.create({
          ...this._args,
          foreignKeyId: payslipId,
        }).list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema:
              ApiSchema.PayslipLineContributionSummaries
                .GetPayslipLineContributionSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
