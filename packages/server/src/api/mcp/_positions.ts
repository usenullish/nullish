import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  ChangePositionService,
  DbCollectionPositions,
  DbPositions,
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

type SelectPositions = Records["Payroll"]["Positions"]["Select"];

export class McpToolsPositions extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsPositions {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListPositions();
    this.#registerGetPosition();
  }

  override registerWriteTools() {
    this.#registerCreatePosition();
    this.#registerChangePosition();
    this.#registerUpdatePosition();
    this.#registerDeletePosition();
  }

  #encodeResponse = (position: SelectPositions) =>
    encodeWithCodecs({
      schema: ApiSchema.Positions.PositionResponseSchema,
      value: position,
    });

  #registerListPositions() {
    this.registerTool({
      title: "list_positions",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the positions of an employment: its working time over time, steady or unsteady, with its working schedule and activity rate (in %). A change, e.g. becoming Kader, is a new position. Returns the active positions: a position is active while it has no end or its end is today or later. Include the ended ones with includeEnded.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.Positions.GetPositionsFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.Positions.GetPositionsResponseSchema),
      fn: async ({ employmentId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<
            SelectPositions,
            never,
            string,
            Records["Payroll"]["Positions"]["Filter"]
          >,
          "list"
        > = DbCollectionPositions.create({
          ...this._args,
          foreignKeyId: employmentId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.Positions.GetPositionsResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetPosition() {
    this.registerTool({
      title: "get_position",
      annotations: READ_ONLY_TOOL,
      description: "Returns a position of an employment by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Positions.GetPositionResponseSchema),
      fn: async ({ id }) => {
        const result = await DbPositions.create(this._args).find({ pKey: id });

        return this.mapResult(result, (position) => ({
          position: nonNullish(position) ? this.#encodeResponse(position) : position,
        }));
      },
    });
  }

  #registerCreatePosition() {
    this.registerTool({
      title: "create_position",
      annotations: WRITE_TOOL,
      description:
        "Adds a position to an employment, e.g. when the employee becomes Kader. Positions of an employment cannot overlap and lie within its start and end: end the current position the day before first, or use change_position. With a steady working time, the activity rate (in %) is required; with an unsteady one, it must be empty.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values: ApiSchema.Positions.CreatePositionRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Positions.CreatePositionResponseSchema),
      fn: async ({ employmentId, values }) => {
        const result = await DbCollectionPositions.create({
          ...this._args,
          foreignKeyId: employmentId,
        }).insert({ values });

        return this.mapResult(result, (position) => ({
          position: this.#encodeResponse(position),
        }));
      },
    });
  }

  #registerChangePosition() {
    this.registerTool({
      title: "change_position",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Changes the working time of an employment from a date, e.g. when the employee becomes Kader or reduces their activity rate: ends the position the day before and adds a new position from that date, without an end. The date must be after the start of the position. With a steady working time, the activity rate (in %) is required; with an unsteady one, it must be empty.",
      inputSchema: z.strictObject({
        positionId: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
        values: ApiSchema.PositionsChange.ChangePositionRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.PositionsChange.ChangePositionResponseSchema),
      fn: async ({ positionId, values }) => {
        const result = await ChangePositionService.create({ ...this._args, positionId }).change({
          values,
        });

        return this.mapResult(result, (position) => ({
          position: this.#encodeResponse(position),
        }));
      },
    });
  }

  #registerUpdatePosition() {
    this.registerTool({
      title: "update_position",
      annotations: UPDATE_TOOL,
      description:
        "Updates a position of an employment. A position used by an issued payslip can only be ended. With a steady working time, the activity rate is required; with an unsteady one, it must be empty. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
        values: ApiSchema.Positions.UpdatePositionRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Positions.UpdatePositionResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbPositions.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (position) => ({
          position: this.#encodeResponse(position),
        }));
      },
    });
  }

  #registerDeletePosition() {
    this.registerTool({
      title: "delete_position",
      annotations: DELETE_TOOL,
      description:
        "Deletes a position of an employment. An employment keeps at least one position, and a position used by a payslip cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.Positions.GetPositionsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Positions.GetPositionResponseSchema),
      fn: async ({ id }) => {
        const result = await DbPositions.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (position) => ({
          position: nonNullish(position) ? this.#encodeResponse(position) : position,
        }));
      },
    });
  }
}
