import {
  DbPayslipIndividualContributions,
  UpdatePayslipIndividualContributionService,
} from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, UPDATE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslipIndividualContributions =
  Records["Payroll"]["PayslipIndividualContributions"]["Select"];

export class McpToolsPayslipIndividualContributions extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipIndividualContributions {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerUpdatePayslipIndividualContribution();
    this.#registerDeletePayslipIndividualContribution();
  }

  #encodeResponse = (contribution: SelectPayslipIndividualContributions) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipIndividualContributions.PayslipIndividualContributionResponseSchema,
      value: contribution,
    });

  #registerUpdatePayslipIndividualContribution() {
    this.registerTool({
      title: "update_payslip_individual_contribution_amount",
      annotations: UPDATE_TOOL,
      description:
        "Updates the amount of an individual contribution of a draft payslip (BVG), the employee or the employer share, e.g. a prorated BVG for an entry during the month. The amount is then kept as entered. The contributions of an issued or paid payslip cannot be changed. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipIndividualContributions.GetPayslipIndividualContributionsRequestSchema
          .shape.id,
        values:
          ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.PayslipIndividualContributions.UpdatePayslipIndividualContributionResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await UpdatePayslipIndividualContributionService.create({
          ...this._args,
          payslipIndividualContributionId: id,
        }).updateAmount({ values });

        return this.mapResult(result, (contribution) => ({
          contribution: this.#encodeResponse(contribution),
        }));
      },
    });
  }

  #registerDeletePayslipIndividualContribution() {
    this.registerTool({
      title: "delete_payslip_individual_contribution",
      annotations: DELETE_TOOL,
      description:
        "Removes an individual contribution (BVG), the employee or the employer share, from a draft payslip. The contributions of an issued or paid payslip cannot be removed.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipIndividualContributions.GetPayslipIndividualContributionsRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          contribution:
            ApiSchema.PayslipIndividualContributions.PayslipIndividualContributionResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbPayslipIndividualContributions.create(this._args).delete({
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
