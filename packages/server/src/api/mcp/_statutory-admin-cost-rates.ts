import {
  DbCollectionStatutoryAdminCostRates,
  DbStatutoryAdminCostRates,
} from "@usenullish/nullish-engine/payroll";
import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import type { Records } from "@usenullish/nullish-schema/records";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DELETE_TOOL,
  WRITE_TOOL,
  READ_ONLY_TOOL,
  McpTools,
  type McpToolsInitArgs,
  UPDATE_TOOL,
} from "./_tools";

type SelectStatutoryAdminCostRates = Records["Payroll"]["StatutoryAdminCostRates"]["Select"];

export class McpToolsStatutoryAdminCostRates extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsStatutoryAdminCostRates {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListStatutoryAdminCostRates();
    this.#registerGetStatutoryAdminCostRate();
  }

  override registerWriteTools() {
    this.#registerCreateStatutoryAdminCostRate();
    this.#registerUpdateStatutoryAdminCostRate();
    this.#registerDeleteStatutoryAdminCostRate();
  }

  #registerListStatutoryAdminCostRates() {
    this.registerTool({
      title: "list_statutory_admin_cost_rates",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the organization's admin cost rates on the statutory contributions, e.g. the admin costs its compensation fund charges on the AHV/IV/EO contributions.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesResponseSchema,
      ),
      fn: async ({ organizationId, query }) => {
        const store: DbCollectionStore<SelectStatutoryAdminCostRates, unknown, string> =
          DbCollectionStatutoryAdminCostRates.create({
            ...this._args,
            foreignKeyId: organizationId,
          });

        const result = await store.list(query);

        return this.mapResult(result, ({ data: rates, pagination }) => ({
          data: rates.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetStatutoryAdminCostRate() {
    this.registerTool({
      title: "get_statutory_admin_cost_rate",
      annotations: READ_ONLY_TOOL,
      description: "Returns an admin cost rate of the organization by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRateResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbStatutoryAdminCostRates.create(this._args).find({ pKey: id });

        return this.mapResult(result, (rate) => ({
          rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
        }));
      },
    });
  }

  #registerCreateStatutoryAdminCostRate() {
    this.registerTool({
      title: "create_statutory_admin_cost_rate",
      annotations: WRITE_TOOL,
      description:
        "Creates an admin cost rate of the organization on a statutory contribution, e.g. 2.55 % charged by the compensation fund on the AHV/IV/EO contributions of each payslip, employee and employer together. The payer must always be the employer. Two rates of the same contribution cannot overlap in time, and a rate cannot change while payslips use it.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.StatutoryAdminCostRates.CreateStatutoryAdminCostRateResponseSchema,
      ),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionStatutoryAdminCostRates.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (rate) => ({
          rate: this.#encodeResponse(rate),
        }));
      },
    });
  }

  #registerUpdateStatutoryAdminCostRate() {
    this.registerTool({
      title: "update_statutory_admin_cost_rate",
      annotations: UPDATE_TOOL,
      description:
        "Updates an admin cost rate of the organization. The current version must be provided for optimistic locking. The payer must always be the employer. A rate used by payslips cannot change, and its dates must cover their last day.",
      inputSchema: z.strictObject({
        id: ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesRequestSchema.shape.id,
        values: ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.StatutoryAdminCostRates.UpdateStatutoryAdminCostRateResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbStatutoryAdminCostRates.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (rate) => ({
          rate: this.#encodeResponse(rate),
        }));
      },
    });
  }

  #registerDeleteStatutoryAdminCostRate() {
    this.registerTool({
      title: "delete_statutory_admin_cost_rate",
      annotations: DELETE_TOOL,
      description:
        "Deletes an admin cost rate of the organization. A rate used by a draft payslip cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRatesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.StatutoryAdminCostRates.GetStatutoryAdminCostRateResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbStatutoryAdminCostRates.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (rate) => ({
          rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
        }));
      },
    });
  }

  #encodeResponse = (rate: SelectStatutoryAdminCostRates) =>
    encodeWithCodecs({
      schema: ApiSchema.StatutoryAdminCostRates.StatutoryAdminCostRatesResponseSchema,
      value: rate,
    });
}
