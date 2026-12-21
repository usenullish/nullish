import {
  DbCollectionOrganizationContributionRates,
  DbOrganizationContributionRates,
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

type SelectOrganizationContributionRates =
  Records["Payroll"]["OrganizationContributionRates"]["Select"];

export class McpToolsOrganizationContributionRates extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsOrganizationContributionRates {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListOrganizationContributionRates();
    this.#registerGetOrganizationContributionRate();
  }

  override registerWriteTools() {
    this.#registerCreateOrganizationContributionRate();
    this.#registerUpdateOrganizationContributionRate();
    this.#registerDeleteOrganizationContributionRate();
  }

  #registerListOrganizationContributionRates() {
    this.registerTool({
      title: "list_organization_contribution_rates",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the contribution rates of the organization's contracts with its fund and insurers, e.g. the family allowance fund or the accident insurance. The rates set by law are not included: list_contribution_rate_summaries returns both.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesResponseSchema,
      ),
      fn: async ({ organizationId, query }) => {
        const store: DbCollectionStore<SelectOrganizationContributionRates, unknown, string> =
          DbCollectionOrganizationContributionRates.create({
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

  #registerGetOrganizationContributionRate() {
    this.registerTool({
      title: "get_organization_contribution_rate",
      annotations: READ_ONLY_TOOL,
      description: "Returns a contribution rate of the organization's contracts by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRateResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbOrganizationContributionRates.create(this._args).find({ pKey: id });

        return this.mapResult(result, (rate) => ({
          rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
        }));
      },
    });
  }

  #registerCreateOrganizationContributionRate() {
    this.registerTool({
      title: "create_organization_contribution_rate",
      annotations: WRITE_TOOL,
      description:
        "Creates a contribution rate of the organization's contracts with its fund and insurers. The rate is a percentage of the salary, paid by the employer or the employee. A rate can be limited to a legal sex, to a contract code (e.g. A1) and to a range of yearly salaries. Two rates of the same contribution, payer, code and legal sex cannot overlap in time. For the occupational and non-occupational accident insurance, set annualMaxSalary to the one of the current unemployment insurance rate (see list_contribution_rate_summaries): it is not set by default.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values:
          ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContributionRates.CreateOrganizationContributionRateResponseSchema,
      ),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionOrganizationContributionRates.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (rate) => ({
          rate: this.#encodeResponse(rate),
        }));
      },
    });
  }

  #registerUpdateOrganizationContributionRate() {
    this.registerTool({
      title: "update_organization_contribution_rate",
      annotations: UPDATE_TOOL,
      description:
        "Updates a contribution rate of the organization's contracts. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesRequestSchema
          .shape.id,
        values:
          ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContributionRates.UpdateOrganizationContributionRateResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbOrganizationContributionRates.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (rate) => ({
          rate: this.#encodeResponse(rate),
        }));
      },
    });
  }

  #registerDeleteOrganizationContributionRate() {
    this.registerTool({
      title: "delete_organization_contribution_rate",
      annotations: DELETE_TOOL,
      description: "Deletes a contribution rate of the organization's contracts.",
      inputSchema: z.strictObject({
        id: ApiSchema.OrganizationContributionRates.GetOrganizationContributionRatesRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.OrganizationContributionRates.GetOrganizationContributionRateResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbOrganizationContributionRates.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (rate) => ({
          rate: nonNullish(rate) ? this.#encodeResponse(rate) : rate,
        }));
      },
    });
  }

  #encodeResponse = (rate: SelectOrganizationContributionRates) =>
    encodeWithCodecs({
      schema: ApiSchema.OrganizationContributionRates.OrganizationContributionRatesResponseSchema,
      value: rate,
    });
}
