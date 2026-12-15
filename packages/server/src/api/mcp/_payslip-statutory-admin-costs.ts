import { DbPayslipStatutoryAdminCosts } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, UPDATE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectPayslipStatutoryAdminCosts = Records["Payroll"]["PayslipStatutoryAdminCosts"]["Select"];

export class McpToolsPayslipStatutoryAdminCosts extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPayslipStatutoryAdminCosts {
    return new this(args);
  }

  override registerReadOnlyTools() {}

  override registerWriteTools() {
    this.#registerUpdatePayslipAdminCost();
    this.#registerDeletePayslipAdminCost();
  }

  #encodeResponse = (contribution: SelectPayslipStatutoryAdminCosts) =>
    encodeWithCodecs({
      schema: ApiSchema.PayslipStatutoryAdminCosts.PayslipStatutoryAdminCostResponseSchema,
      value: contribution,
    });

  #registerUpdatePayslipAdminCost() {
    this.registerTool({
      title: "update_payslip_admin_cost",
      annotations: UPDATE_TOOL,
      description:
        "Updates the base of the admin costs of a draft payslip, the AHV/IV/EO contributions they are charged on. The amount is computed from the base and the rate. The admin costs of an issued or paid payslip cannot be changed. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostsRequestSchema.shape
          .id,
        values: ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.PayslipStatutoryAdminCosts.UpdatePayslipStatutoryAdminCostResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbPayslipStatutoryAdminCosts.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (contribution) => ({
          contribution: this.#encodeResponse(contribution),
        }));
      },
    });
  }

  #registerDeletePayslipAdminCost() {
    this.registerTool({
      title: "delete_payslip_admin_cost",
      annotations: DELETE_TOOL,
      description:
        "Removes the admin costs from a draft payslip. The admin costs of an issued or paid payslip cannot be removed.",
      inputSchema: z.strictObject({
        id: ApiSchema.PayslipStatutoryAdminCosts.GetPayslipStatutoryAdminCostsRequestSchema.shape
          .id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          contribution:
            ApiSchema.PayslipStatutoryAdminCosts.PayslipStatutoryAdminCostResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbPayslipStatutoryAdminCosts.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (contribution) => ({
          contribution: nonNullish(contribution)
            ? this.#encodeResponse(contribution)
            : contribution,
        }));
      },
    });
  }
}
