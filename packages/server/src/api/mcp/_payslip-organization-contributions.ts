import { DbPayslipOrganizationContributions } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, UPDATE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslipOrganizationContributions =
  Records["Payroll"]["PayslipOrganizationContributions"]["Select"];

export class McpToolsPayslipOrganizationContributions extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipOrganizationContributions {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerUpdatePayslipOrganizationContribution();
    this.#registerDeletePayslipOrganizationContribution();
  }

  #encodeResponse = (contribution: SelectPayslipOrganizationContributions) =>
    encodeWithCodecs({
      schema:
        ApiSchema.PayslipOrganizationContributions.PayslipOrganizationContributionResponseSchema,
      value: contribution,
    });

  #registerUpdatePayslipOrganizationContribution() {
    this.registerTool({
      title: "update_payslip_organization_contribution",
      annotations: UPDATE_TOOL,
      description:
        "Updates the base of a contribution of a draft payslip at a rate of the organization (FAK, BU, NBU, KTG), the employee or the employer share. The amount is computed from the base and the rate. The contributions of an issued or paid payslip cannot be changed. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipOrganizationContributions
          .GetPayslipOrganizationContributionsRequestSchema.shape.id,
        values:
          ApiSchema.PayslipOrganizationContributions
            .UpdatePayslipOrganizationContributionRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.PayslipOrganizationContributions
          .UpdatePayslipOrganizationContributionResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbPayslipOrganizationContributions.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (contribution) => ({
          contribution: this.#encodeResponse(contribution),
        }));
      },
    });
  }

  #registerDeletePayslipOrganizationContribution() {
    this.registerTool({
      title: "delete_payslip_organization_contribution",
      annotations: DELETE_TOOL,
      description:
        "Removes a contribution at a rate of the organization, the employee or the employer share, from a draft payslip. The contributions of an issued or paid payslip cannot be removed.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipOrganizationContributions
          .GetPayslipOrganizationContributionsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          contribution:
            ApiSchema.PayslipOrganizationContributions.PayslipOrganizationContributionResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbPayslipOrganizationContributions.create(this._args).delete({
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
