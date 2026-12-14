import { UpdateInsurancesService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { toJsonSchema } from "../types/json-response";
import { UPDATE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsInsurances extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsInsurances {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerUpdateInsurances();
  }

  #registerUpdateInsurances() {
    this.registerTool({
      title: "update_insurances",
      annotations: UPDATE_TOOL,
      description:
        "Insures employments in contracts and removes them from contracts, all at once. To insure, give the employment and an organization contribution rate of the contract: its contribution and code are copied to the employment. To remove, give the id of the employment contribution (see list_insurance_summaries). Nothing is applied if one insurance fails, e.g. an employment already insured in the contract.",
      inputSchema: ApiSchema.InsurancesUpdate.UpdateInsurancesRequestSchema,
      outputSchema: toJsonSchema(ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema),
      fn: async (args) => {
        const result = await UpdateInsurancesService.create(this._args).update(args);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.InsurancesUpdate.UpdateInsurancesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
