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
import { DELETE_TOOL, READ_ONLY_TOOL, WRITE_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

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
        "Returns the years a working retiree of an employment waived the exemption of their social security contributions (the AHV exemption of CHF 1,400 a month), one per year.",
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
        "Records that a working retiree of an employment waives the exemption of their social security contributions for a year, so that the AHV is calculated on their whole salary. A year can be waived once, must be a year of the employment, and cannot be added once the employment has a payslip in that year.",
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

  #registerDeleteExemptionWaiver() {
    this.registerTool({
      title: "delete_exemption_waiver",
      annotations: DELETE_TOOL,
      description:
        "Removes the exemption waiver of a year from an employment. It cannot be removed once the employment has a payslip in that year.",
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
