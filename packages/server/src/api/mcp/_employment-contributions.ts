import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  DbCollectionEmploymentContributions,
  DbEmploymentContributions,
} from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { DELETE_TOOL, READ_ONLY_TOOL, WRITE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

type SelectEmploymentContributions = Records["Payroll"]["EmploymentContributions"]["Select"];

export class McpToolsEmploymentContributions extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsEmploymentContributions {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListEmploymentContributions();
  }

  override registerWriteTools() {
    this.#registerCreateEmploymentContribution();
    this.#registerDeleteEmploymentContribution();
  }

  #encodeResponse = (contribution: SelectEmploymentContributions) =>
    encodeWithCodecs({
      schema: ApiSchema.EmploymentContributions.EmploymentContributionResponseSchema,
      value: contribution,
    });

  #registerListEmploymentContributions() {
    this.registerTool({
      title: "list_employment_contributions",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the insurance contracts an employment is insured in: each a contribution of the organization (accident, sickness, family allowance…) with the code of its contract, e.g. the non-occupational accident insurance A1. The employment pays the rates of the organization with the same contribution and code (see list_contribution_rate_summaries). AHV and ALV apply to every employment and are not listed.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmploymentContributions.GetEmploymentContributionsResponseSchema,
      ),
      fn: async ({ employmentId, query }) => {
        const store: Pick<
          DbCollectionStore<SelectEmploymentContributions, never, string>,
          "list"
        > = DbCollectionEmploymentContributions.create({
          ...this._args,
          foreignKeyId: employmentId,
        });

        const result = await store.list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.EmploymentContributions.GetEmploymentContributionsResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerCreateEmploymentContribution() {
    this.registerTool({
      title: "create_employment_contribution",
      annotations: WRITE_TOOL,
      description:
        "Insures an employment in a contract of the organization: a contribution with the code of its contract, e.g. the sickness insurance A1. The same contribution and code cannot be added twice, but an employment can have several codes of the same contribution, e.g. the sickness insurance A1 and the supplementary A2.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values: ApiSchema.EmploymentContributions.CreateEmploymentContributionRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmploymentContributions.CreateEmploymentContributionResponseSchema,
      ),
      fn: async ({ employmentId, values }) => {
        const result = await DbCollectionEmploymentContributions.create({
          ...this._args,
          foreignKeyId: employmentId,
        }).insert({ values });

        return this.mapResult(result, (contribution) => ({
          contribution: this.#encodeResponse(contribution),
        }));
      },
    });
  }

  #registerDeleteEmploymentContribution() {
    this.registerTool({
      title: "delete_employment_contribution",
      annotations: DELETE_TOOL,
      description: "Removes an insurance contract from an employment.",
      inputSchema: z.strictObject({
        id: ApiSchema.EmploymentContributions.GetEmploymentContributionsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          contribution:
            ApiSchema.EmploymentContributions.EmploymentContributionResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbEmploymentContributions.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (contribution) => ({
          contribution: nonNullish(contribution)
            ? this.#encodeResponse(contribution)
            : contribution,
        }));
      },
    });
  }
}
