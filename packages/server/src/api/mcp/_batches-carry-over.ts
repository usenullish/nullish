import { CarryOverPayslipsService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import { PAY_PAYSLIPS_MAX } from "@usenullish/nullish-schema/services";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DESTRUCTIVE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsBatchesCarryOver extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsBatchesCarryOver {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerCarryOverPayslips();
  }

  #registerCarryOverPayslips() {
    this.registerTool({
      title: "carry_over_payslips",
      annotations: DESTRUCTIVE_TOOL,
      description: `Carries over up to ${PAY_PAYSLIPS_MAX} draft payslips of a draft payroll batch, for a month paid with another software before the organization switched. Sets them to paid, or to issued when they are still to pay, without booking anything in the journal. The other payslips stay drafts, and the batch is issued or paid once it has no draft left. To book the salaries use issue_payslips instead. Carry over the months in order, the yearly limits do not count drafts.`,
      inputSchema: z.strictObject({
        batchId: ApiSchema.Batches.BatchResponseSchema.shape.id,
        values: ApiSchema.BatchesCarryOver.CarryOverPayslipsRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.BatchesCarryOver.CarryOverPayslipsResponseSchema),
      fn: async ({ batchId, values }) => {
        const result = await CarryOverPayslipsService.create({ ...this._args, batchId }).carryOver(
          values,
        );

        return this.mapResult(result, (batch) => ({
          batch: encodeWithCodecs({
            schema: ApiSchema.Batches.BatchResponseSchema,
            value: batch,
          }),
        }));
      },
    });
  }
}
