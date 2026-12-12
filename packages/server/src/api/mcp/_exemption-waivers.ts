import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  DbCollectionExemptionWaivers,
  DbExemptionWaivers,
} from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs, nonNullish } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import {
  DELETE_TOOL,
  READ_ONLY_TOOL,
  UPDATE_TOOL,
  WRITE_TOOL,
  McpTools,
  type McpToolsInitArgs,
} from "./_tools";

type SelectExemptionWaivers = Records["Payroll"]["ExemptionWaivers"]["Select"];

export class McpToolsExemptionWaivers extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsExemptionWaivers {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListExemptionWaivers();
  }

  override registerWriteTools() {
    this.#registerCreateExemptionWaiver();
    this.#registerUpdateExemptionWaiver();
    this.#registerDeleteExemptionWaiver();
  }

  #encodeResponse = (waiver: SelectExemptionWaivers) =>
    encodeWithCodecs({
      schema: ApiSchema.ExemptionWaivers.ExemptionWaiverResponseSchema,
      value: waiver,
    });

  #registerListExemptionWaivers() {
    this.registerTool({
      title: "list_exemption_waivers",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the exemptions of social security contributions an employee waived for an employment: the retiree exemption (AHV exemption of CHF 1,400 a month) or the small salary (contributions only owed on request up to CHF 2,500 a year). Each waiver holds from its start year until its end year, or until revoked without end year.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.ExemptionWaivers.GetExemptionWaiversResponseSchema),
      fn: async ({ employmentId, query }) => {
        const store: Pick<
          DbCollectionStore<SelectExemptionWaivers, never, string>,
          "list"
        > = DbCollectionExemptionWaivers.create({
          ...this._args,
          foreignKeyId: employmentId,
        });

        const result = await store.list(query);

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.ExemptionWaivers.GetExemptionWaiversResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerCreateExemptionWaiver() {
    this.registerTool({
      title: "create_exemption_waiver",
      annotations: WRITE_TOOL,
      description:
        "Records that an employee waives an exemption of their social security contributions for an employment, from a start year until an end year or, without end year, until revoked: the retiree exemption, so that the AHV is calculated on their whole salary, or the small salary, so that the contributions are owed on a salary up to CHF 2,500 a year. An employment has at most one waiver of each exemption covering a year, the start year must be a year of the employment, and a year with a payslip cannot be waived afterwards.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values: ApiSchema.ExemptionWaivers.CreateExemptionWaiverRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.ExemptionWaivers.CreateExemptionWaiverResponseSchema),
      fn: async ({ employmentId, values }) => {
        const result = await DbCollectionExemptionWaivers.create({
          ...this._args,
          foreignKeyId: employmentId,
        }).insert({ values });

        return this.mapResult(result, (waiver) => ({
          waiver: this.#encodeResponse(waiver),
        }));
      },
    });
  }

  #registerUpdateExemptionWaiver() {
    this.registerTool({
      title: "update_exemption_waiver",
      annotations: UPDATE_TOOL,
      description:
        "Updates the years of an exemption waiver, e.g. sets its end year when the employee revokes it. A year with a payslip cannot be waived or stop being waived afterwards, so a waiver can only be ended in the year of its latest payslip or later. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.ExemptionWaivers.GetExemptionWaiversRequestSchema.shape.id,
        values: ApiSchema.ExemptionWaivers.UpdateExemptionWaiverRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.ExemptionWaivers.UpdateExemptionWaiverResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbExemptionWaivers.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (waiver) => ({
          waiver: this.#encodeResponse(waiver),
        }));
      },
    });
  }

  #registerDeleteExemptionWaiver() {
    this.registerTool({
      title: "delete_exemption_waiver",
      annotations: DELETE_TOOL,
      description:
        "Removes an exemption waiver from an employment. It cannot be removed once the employment has a payslip in one of its years.",
      inputSchema: z.strictObject({
        id: ApiSchema.ExemptionWaivers.GetExemptionWaiversRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        z.strictObject({
          waiver: ApiSchema.ExemptionWaivers.ExemptionWaiverResponseSchema.nullish(),
        }),
      ),
      fn: async ({ id }) => {
        const result = await DbExemptionWaivers.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (waiver) => ({
          waiver: nonNullish(waiver) ? this.#encodeResponse(waiver) : waiver,
        }));
      },
    });
  }
}
