import { PayPayslipService } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DESTRUCTIVE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

export class McpToolsPayslipsLifecycle extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipsLifecycle {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerPayPayslip();
  }

  #registerPayPayslip() {
    this.registerTool({
      title: "pay_payslip",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Records the payment of an issued payslip for its full amount to pay and books it in the journal. Pass the bankRelationId of the bank account the salary was paid from to book it on its ledger account; without it, the payment is booked on the bank_account system account.",
      inputSchema: z.strictObject({
        payslipId: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
        values: ApiSchema.PayslipsPay.PayPayslipRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.PayslipsPay.PayPayslipResponseSchema),
      fn: async ({ payslipId, values }) => {
        const result = await PayPayslipService.create({ ...this._args, payslipId }).pay(values);

        return this.mapResult(result, (payslip) => ({
          payslip: encodeWithCodecs({
            schema: ApiSchema.PayslipSummaries.PayslipResponseSchema,
            value: payslip,
          }),
        }));
      },
    });
  }
}
