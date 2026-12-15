import { DbPayslipStatutoryContributions } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, UPDATE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslipStatutoryContributions =
  Records["Payroll"]["PayslipStatutoryContributions"]["Select"];

export class McpToolsPayslipStatutoryContributions extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipStatutoryContributions {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerUpdatePayslipStatutoryContribution();
    this.#registerDeletePayslipStatutoryContribution();
  }

  #encodeResponse = (contribution: SelectPayslipStatutoryContributions) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipStatutoryContributions.PayslipStatutoryContributionResponseSchema,
      value: contribution,
    });

  #registerUpdatePayslipStatutoryContribution() {
    this.registerTool({
      title: "update_payslip_statutory_contribution",
      annotations: UPDATE_TOOL,
      description:
        "Updates the base of a statutory contribution of a draft payslip (AHV/IV/EO, ALV), the employee or the employer share, e.g. the AHV base of a retiree. The amount is computed from the base and the rate. The contributions of an issued or paid payslip cannot be changed. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionsRequestSchema
          .shape.id,
        values:
          ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.PayslipStatutoryContributions.UpdatePayslipStatutoryContributionResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbPayslipStatutoryContributions.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (contribution) => ({
          contribution: this.#encodeResponse(contribution),
        }));
      },
    });
  }

  #registerDeletePayslipStatutoryContribution() {
    this.registerTool({
      title: "delete_payslip_statutory_contribution",
      annotations: DELETE_TOOL,
      description:
        "Removes a statutory contribution, the employee or the employer share, from a draft payslip. The contributions of an issued or paid payslip cannot be removed.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipStatutoryContributions.GetPayslipStatutoryContributionsRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          contribution:
            ApiSchema.PayslipStatutoryContributions.PayslipStatutoryContributionResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbPayslipStatutoryContributions.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (contribution) => ({
          contribution: nonNullish(contribution)
            ? this.#encodeResponse(contribution)
            : contribution,
        }));
      },
    });
  }
}
