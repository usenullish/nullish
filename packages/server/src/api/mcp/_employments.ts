import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { DbCollectionEmployments, DbEmployments } from "@usenullish/nullish-engine/payroll";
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

type SelectEmployments = Records["Payroll"]["Employments"]["Select"];
type FilterEmployments = Records["Payroll"]["Employments"]["Filter"];

export class McpToolsEmployments extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsEmployments {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListEmployments();
    this.#registerGetEmployment();
  }

  override registerWriteTools() {
    this.#registerCreateEmployment();
    this.#registerUpdateEmployment();
    this.#registerDeleteEmployment();
  }

  #encodeResponse = (employment: SelectEmployments) =>
    encodeWithCodecs({
      schema: ApiSchema.Employments.EmploymentResponseSchema,
      value: employment,
    });

  #registerListEmployments() {
    this.registerTool({
      title: "list_employments",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the active employment of an employee: entry, exit and working time. An employment is active while it has no exit or its exit is today or later. An employee has one employment at a time, several over time: include the ended ones with includeEnded.",
      inputSchema: z.strictObject({
        employeeId: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.Employments.GetEmploymentsFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.Employments.GetEmploymentsResponseSchema),
      fn: async ({ employeeId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<SelectEmployments, never, string, FilterEmployments>,
          "list"
        > = DbCollectionEmployments.create({
          ...this._args,
          foreignKeyId: employeeId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.Employments.GetEmploymentsResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetEmployment() {
    this.registerTool({
      title: "get_employment",
      annotations: READ_ONLY_TOOL,
      description: "Returns an employment of an employee by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employments.GetEmploymentResponseSchema),
      fn: async ({ id }) => {
        const result = await DbEmployments.create(this._args).find({ pKey: id });

        return this.mapResult(result, (employment) => ({
          employment: nonNullish(employment) ? this.#encodeResponse(employment) : employment,
        }));
      },
    });
  }

  #registerCreateEmployment() {
    this.registerTool({
      title: "create_employment",
      annotations: WRITE_TOOL,
      description:
        "Adds an employment to an employee. Employments of an employee cannot overlap: a re-entry starts after the previous one ended, and an employment without an end runs indefinitely. With a steady working time, the weekly hours and the activity rate (in %) are required; with an unsteady one, they must be empty.",
      inputSchema: z.strictObject({
        employeeId: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        values: ApiSchema.Employments.CreateEmploymentRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employments.CreateEmploymentResponseSchema),
      fn: async ({ employeeId, values }) => {
        const result = await DbCollectionEmployments.create({
          ...this._args,
          foreignKeyId: employeeId,
        }).insert({ values });

        return this.mapResult(result, (employment) => ({
          employment: this.#encodeResponse(employment),
        }));
      },
    });
  }

  #registerUpdateEmployment() {
    this.registerTool({
      title: "update_employment",
      annotations: UPDATE_TOOL,
      description:
        "Updates an employment of an employee, e.g. sets its end when the employee leaves. Employments of an employee cannot overlap. With a steady working time, the weekly hours and the activity rate are required; with an unsteady one, they must be empty. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values: ApiSchema.Employments.UpdateEmploymentRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employments.UpdateEmploymentResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbEmployments.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (employment) => ({
          employment: this.#encodeResponse(employment),
        }));
      },
    });
  }

  #registerDeleteEmployment() {
    this.registerTool({
      title: "delete_employment",
      annotations: DELETE_TOOL,
      description:
        "Deletes an employment of an employee with its wages and contributions. An employment with payslips cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employments.GetEmploymentResponseSchema),
      fn: async ({ id }) => {
        const result = await DbEmployments.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (employment) => ({
          employment: nonNullish(employment) ? this.#encodeResponse(employment) : employment,
        }));
      },
    });
  }
}
