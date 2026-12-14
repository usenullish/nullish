import {
  DbCollectionPayslipSummaries,
  DbPayslipSummaries,
} from "@usenullish/nullish-engine/payroll";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsPayslipSummaries extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipSummaries {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListPayslipSummaries();
    this.#registerGetPayslipSummary();
  }

  override registerWriteTools() {}

  #registerListPayslipSummaries() {
    this.registerTool({
      title: "list_payslip_summaries",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the payslips of a payroll batch with their employee: the dates the payslip covers, its currency, exchange rate and status (draft, issued or paid).",
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema),
      fn: async ({ batchId, query }) => {
        const result = await DbCollectionPayslipSummaries.create({
          ...this._args,
          foreignKeyId: batchId,
        }).list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.PayslipSummaries.GetPayslipSummariesResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetPayslipSummary() {
    this.registerTool({
      title: "get_payslip_summary",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns a payslip by its ID with its employee, its gross and the amount to pay: the dates the payslip covers, its currency, exchange rate and status (draft, issued or paid).",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.PayslipSummaries.GetPayslipSummaryResponseSchema),
      fn: async ({ id }) => {
        const result = await DbPayslipSummaries.create(this._args).find({ pKey: id });

        return this.mapResult(result, (payslipSummary) => ({
          payslipSummary: nonNullish(payslipSummary)
            ? encodeWithCodecs({
                schema: ApiSchema.PayslipSummaries.PayslipSummarySchema,
                value: payslipSummary,
              })
            : payslipSummary,
        }));
      },
    });
  }
}
