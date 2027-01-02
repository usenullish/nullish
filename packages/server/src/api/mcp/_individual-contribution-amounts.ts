import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  ChangeIndividualContributionAmountService,
  DbCollectionIndividualContributionAmounts,
  DbIndividualContributionAmounts,
} from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DELETE_TOOL,
  DESTRUCTIVE_TOOL,
  READ_ONLY_TOOL,
  UPDATE_TOOL,
  WRITE_TOOL,
  McpTools,
  type McpToolsInitArgs,
} from "./_tools";

type SelectIndividualContributionAmounts =
  Records["Payroll"]["IndividualContributionAmounts"]["Select"];

export class McpToolsIndividualContributionAmounts extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsIndividualContributionAmounts {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListIndividualContributionAmounts();
    this.#registerGetIndividualContributionAmount();
  }

  override registerWriteTools() {
    this.#registerCreateIndividualContributionAmount();
    this.#registerChangeIndividualContributionAmount();
    this.#registerUpdateIndividualContributionAmount();
    this.#registerDeleteIndividualContributionAmount();
  }

  #encodeResponse = (amount: SelectIndividualContributionAmounts) =>
    encodeWithCodecs({
      schema: ApiSchema.IndividualContributionAmounts.IndividualContributionAmountResponseSchema,
      value: amount,
    });

  #registerListIndividualContributionAmounts() {
    this.registerTool({
      title: "list_individual_contribution_amounts",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the individual contribution amounts of an employment: the contributions set per person rather than as a rate, e.g. the BVG contributions the pension fund calculates, each with its contract code, its payer (employee, employer or both), an amount per month or per year in a currency, valid from a date. Returns the active amounts: an amount is active while it has no end or its end is today or later. Include the ended ones with includeEnded.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters:
          ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsResponseSchema,
      ),
      fn: async ({ employmentId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<
            SelectIndividualContributionAmounts,
            never,
            string,
            Records["Payroll"]["IndividualContributionAmounts"]["Filter"]
          >,
          "list"
        > = DbCollectionIndividualContributionAmounts.create({
          ...this._args,
          foreignKeyId: employmentId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema:
              ApiSchema.IndividualContributionAmounts
                .GetIndividualContributionAmountsResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetIndividualContributionAmount() {
    this.registerTool({
      title: "get_individual_contribution_amount",
      annotations: READ_ONLY_TOOL,
      description: "Returns an individual contribution amount of an employment by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbIndividualContributionAmounts.create(this._args).find({ pKey: id });

        return this.mapResult(result, (amount) => ({
          amount: nonNullish(amount) ? this.#encodeResponse(amount) : amount,
        }));
      },
    });
  }

  #registerCreateIndividualContributionAmount() {
    this.registerTool({
      title: "create_individual_contribution_amount",
      annotations: WRITE_TOOL,
      description:
        "Adds an individual contribution amount to an employment, e.g. the monthly BVG contribution of the employee. An employment has at most one amount at a time per contribution, code and payer: end the current one the day before first, or use change_individual_contribution_amount. Refused while a draft payslip covers its dates.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values:
          ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmounts.CreateIndividualContributionAmountResponseSchema,
      ),
      fn: async ({ employmentId, values }) => {
        const result = await DbCollectionIndividualContributionAmounts.create({
          ...this._args,
          foreignKeyId: employmentId,
        }).insert({ values });

        return this.mapResult(result, (amount) => ({
          amount: this.#encodeResponse(amount),
        }));
      },
    });
  }

  #registerChangeIndividualContributionAmount() {
    this.registerTool({
      title: "change_individual_contribution_amount",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Changes an individual contribution amount of an employment from a date, e.g. the new BVG contribution sent by the pension fund: ends the amount the day before and adds a new amount of the same contribution, code and payer from that date, without an end. The date must be after the start of the amount. Refused while a draft payslip covers the change.",
      inputSchema: z.strictObject({
        amountId:
          ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema
            .shape.id,
        values:
          ApiSchema.IndividualContributionAmountsChange
            .ChangeIndividualContributionAmountRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmountsChange
          .ChangeIndividualContributionAmountResponseSchema,
      ),
      fn: async ({ amountId, values }) => {
        const result = await ChangeIndividualContributionAmountService.create({
          ...this._args,
          individualContributionAmountId: amountId,
        }).change({
          values,
        });

        return this.mapResult(result, (amount) => ({
          amount: this.#encodeResponse(amount),
        }));
      },
    });
  }

  #registerUpdateIndividualContributionAmount() {
    this.registerTool({
      title: "update_individual_contribution_amount",
      annotations: UPDATE_TOOL,
      description:
        "Updates an individual contribution amount of an employment. Refused while a draft payslip covers its dates. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema
          .shape.id,
        values:
          ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmounts.UpdateIndividualContributionAmountResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbIndividualContributionAmounts.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (amount) => ({
          amount: this.#encodeResponse(amount),
        }));
      },
    });
  }

  #registerDeleteIndividualContributionAmount() {
    this.registerTool({
      title: "delete_individual_contribution_amount",
      annotations: DELETE_TOOL,
      description:
        "Deletes an individual contribution amount of an employment. Refused while a draft payslip covers its dates.",
      inputSchema: z.strictObject({
        id: ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountsRequestSchema
          .shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.IndividualContributionAmounts.GetIndividualContributionAmountResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbIndividualContributionAmounts.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (amount) => ({
          amount: nonNullish(amount) ? this.#encodeResponse(amount) : amount,
        }));
      },
    });
  }
}
