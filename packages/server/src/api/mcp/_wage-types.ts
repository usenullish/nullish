import { DbCollectionWageTypes, DbWageTypes } from "@usenullish/nullish-engine/payroll";
import { ApiSchema } from "@usenullish/nullish-schema/server";
import type { Composites } from "@usenullish/nullish-schema/composites";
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

type SelectWageType = Composites["WageTypes"]["Select"];

export class McpToolsWageTypes extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsWageTypes {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerGetWageType();
  }

  override registerWriteTools() {
    this.#registerCreateWageType();
    this.#registerUpdateWageType();
    this.#registerDeleteWageType();
  }

  #registerGetWageType() {
    this.registerTool({
      title: "get_wage_type",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns a wage type of the organization by its ID, with the contributions it is subject to and the recurrences its wages can be paid with.",
      inputSchema: z.strictObject({
        id: ApiSchema.WageTypes.GetWageTypesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.WageTypes.GetWageTypeResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWageTypes.create(this._args).find({ pKey: id });

        return this.mapResult(result, (wageType) => ({
          wageType: nonNullish(wageType) ? this.#encodeResponse(wageType) : wageType,
        }));
      },
    });
  }

  #registerCreateWageType() {
    this.registerTool({
      title: "create_wage_type",
      annotations: WRITE_TOOL,
      description:
        "Creates a wage type of the organization: a part of the salary, earned or deducted, booked on a leaf account of the organization. Its code must be unique in the organization. The contributions list the insurances its amounts count for (AHV/ALV, UVG, KTG). The recurrences, at least one, list how its wages can be paid: monthly, yearly or one_time.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.WageTypes.CreateWageTypeRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WageTypes.CreateWageTypeResponseSchema),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionWageTypes.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (wageType) => ({
          wageType: this.#encodeResponse(wageType),
        }));
      },
    });
  }

  #registerUpdateWageType() {
    this.registerTool({
      title: "update_wage_type",
      annotations: UPDATE_TOOL,
      description:
        "Updates a wage type of the organization. When contributions or recurrences are provided, they replace the current ones; otherwise the current ones are kept. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.WageTypes.GetWageTypesRequestSchema.shape.id,
        values: ApiSchema.WageTypes.UpdateWageTypeRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WageTypes.UpdateWageTypeResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbWageTypes.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (wageType) => ({
          wageType: this.#encodeResponse(wageType),
        }));
      },
    });
  }

  #registerDeleteWageType() {
    this.registerTool({
      title: "delete_wage_type",
      annotations: DELETE_TOOL,
      description:
        "Deletes a wage type of the organization with its contributions and recurrences. The wage types the payroll books its contributions on cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.WageTypes.GetWageTypesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.WageTypes.GetWageTypeResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWageTypes.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (wageType) => ({
          wageType: nonNullish(wageType) ? this.#encodeResponse(wageType) : wageType,
        }));
      },
    });
  }

  #encodeResponse = (wageType: SelectWageType) =>
    encodeWithCodecs({
      schema: ApiSchema.WageTypes.WageTypeResponseSchema,
      value: wageType,
    });
}
