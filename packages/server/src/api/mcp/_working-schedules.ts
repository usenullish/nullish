import {
  DbCollectionWorkingSchedules,
  DbWorkingSchedules,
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

type SelectWorkingSchedules = Records["Payroll"]["WorkingSchedules"]["Select"];

export class McpToolsWorkingSchedules extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsWorkingSchedules {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListWorkingSchedules();
    this.#registerGetWorkingSchedule();
  }

  override registerWriteTools() {
    this.#registerCreateWorkingSchedule();
    this.#registerUpdateWorkingSchedule();
    this.#registerDeleteWorkingSchedule();
  }

  #registerListWorkingSchedules() {
    this.registerTool({
      title: "list_working_schedules",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the working schedules of the organization: the weekly hours of a full-time employment, the base of the activity workingSchedule of the employments referencing them.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WorkingSchedules.GetWorkingSchedulesResponseSchema),
      fn: async ({ organizationId, query }) => {
        const store: DbCollectionStore<SelectWorkingSchedules, unknown, string> =
          DbCollectionWorkingSchedules.create({
            ...this._args,
            foreignKeyId: organizationId,
          });

        const result = await store.list(query);

        return this.mapResult(result, ({ data: schedules, pagination }) => ({
          data: schedules.map(this.#encodeResponse),
          pagination,
        }));
      },
    });
  }

  #registerGetWorkingSchedule() {
    this.registerTool({
      title: "get_working_schedule",
      annotations: READ_ONLY_TOOL,
      description: "Returns a working schedule of the organization by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.WorkingSchedules.GetWorkingSchedulesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.WorkingSchedules.GetWorkingScheduleResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWorkingSchedules.create(this._args).find({ pKey: id });

        return this.mapResult(result, (workingSchedule) => ({
          workingSchedule: nonNullish(workingSchedule)
            ? this.#encodeResponse(workingSchedule)
            : workingSchedule,
        }));
      },
    });
  }

  #registerCreateWorkingSchedule() {
    this.registerTool({
      title: "create_working_schedule",
      annotations: WRITE_TOOL,
      description:
        "Creates a working schedule of the organization: the weekly hours of a full-time employment, with an optional description (e.g. Kader). Every employment references a working schedule, its weekly hours being the hours of the schedule times its activity workingSchedule.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.WorkingSchedules.CreateWorkingScheduleRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WorkingSchedules.CreateWorkingScheduleResponseSchema),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionWorkingSchedules.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (workingSchedule) => ({
          workingSchedule: this.#encodeResponse(workingSchedule),
        }));
      },
    });
  }

  #registerUpdateWorkingSchedule() {
    this.registerTool({
      title: "update_working_schedule",
      annotations: UPDATE_TOOL,
      description:
        "Updates a working schedule of the organization. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.WorkingSchedules.GetWorkingSchedulesRequestSchema.shape.id,
        values: ApiSchema.WorkingSchedules.UpdateWorkingScheduleRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WorkingSchedules.UpdateWorkingScheduleResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbWorkingSchedules.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (workingSchedule) => ({
          workingSchedule: this.#encodeResponse(workingSchedule),
        }));
      },
    });
  }

  #registerDeleteWorkingSchedule() {
    this.registerTool({
      title: "delete_working_schedule",
      annotations: DELETE_TOOL,
      description:
        "Deletes a working schedule of the organization. A schedule referenced by an employment cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.WorkingSchedules.GetWorkingSchedulesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.WorkingSchedules.GetWorkingScheduleResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWorkingSchedules.create(this._args).delete({
          pKey: id,
        });

        return this.mapResult(result, (workingSchedule) => ({
          workingSchedule: nonNullish(workingSchedule)
            ? this.#encodeResponse(workingSchedule)
            : workingSchedule,
        }));
      },
    });
  }

  #encodeResponse = (workingSchedule: SelectWorkingSchedules) =>
    encodeWithCodecs({
      schema: ApiSchema.WorkingSchedules.WorkingSchedulesResponseSchema,
      value: workingSchedule,
    });
}
