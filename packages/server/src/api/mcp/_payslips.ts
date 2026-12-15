import { DbPayslips } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslips = Records["Payroll"]["Payslips"]["Select"];

export class McpToolsPayslips extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslips {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerDeletePayslip();
  }

  #encodeResponse = (payslip: SelectPayslips) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipSummaries.PayslipResponseSchema,
      value: payslip,
    });

  #registerDeletePayslip() {
    this.registerTool({
      title: "delete_payslip",
      annotations: DELETE_TOOL,
      description:
        "Deletes a draft payslip with its lines and contributions, e.g. to generate it again with the missing payslips of its batch. An issued or paid payslip cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipSummaries.PayslipResponseSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          payslip: ApiSchema.PayslipSummaries.PayslipResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbPayslips.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (payslip) => ({
          payslip: nonNullish(payslip) ? this.#encodeResponse(payslip) : payslip,
        }));
      },
    });
  }
}
