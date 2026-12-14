import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { DbCollectionPayslipLines } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslipLines = Records["Payroll"]["PayslipLines"]["Select"];

export class McpToolsPayslipLines extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipLines {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListPayslipLines();
  }

  override registerWriteTools() {}

  #registerListPayslipLines() {
    this.registerTool({
      title: "list_payslip_lines",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the lines of a payslip: each a wage type (see list_wage_type_summaries) with a quantity, a unit price and the amount, the quantity times the unit price rounded as the payroll settings say.",
      inputSchema: z.strictObject({
        payslipId: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.PayslipLines.GetPayslipLinesResponseSchema),
      fn: async ({ payslipId, query }) => {
        const store: Pick<
          DbCollectionStore<SelectPayslipLines, never, string>,
          "list"
        > = DbCollectionPayslipLines.create({
          ...this._args,
          foreignKeyId: payslipId,
        });

        const result = await store.list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.PayslipLines.GetPayslipLinesResponseSchema,
            value,
          }),
        );
      },
    });
  }
}
