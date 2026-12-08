import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { DbCollectionEmployees, DbEmployees } from "@usenullish/nullish-engine/payroll";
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

type SelectEmployees = Records["Payroll"]["Employees"]["Select"];
type FilterEmployees = Records["Payroll"]["Employees"]["Filter"];

export class McpToolsEmployees extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsEmployees {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListEmployees();
    this.#registerGetEmployee();
  }

  override registerWriteTools() {
    this.#registerCreateEmployee();
    this.#registerUpdateEmployee();
    this.#registerDeleteEmployee();
  }

  #encodeResponse = (employee: SelectEmployees) =>
    encodeWithCodecs({
      schema: ApiSchema.Employees.EmployeeResponseSchema,
      value: employee,
    });

  #registerListEmployees() {
    this.registerTool({
      title: "list_employees",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the employees of an organization: their number, name, social insurance number (AHV), birth date, nationality, civil status, residence category, withholding tax code, address and contact. Search the last name, the first name and the social insurance number.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.Employees.GetEmployeesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.Employees.GetEmployeesResponseSchema),
      fn: async ({ organizationId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<SelectEmployees, never, string, FilterEmployees>,
          "list"
        > = DbCollectionEmployees.create({
          ...this._args,
          foreignKeyId: organizationId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.Employees.GetEmployeesResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetEmployee() {
    this.registerTool({
      title: "get_employee",
      annotations: READ_ONLY_TOOL,
      description: "Returns an employee of the organization by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employees.GetEmployeeResponseSchema),
      fn: async ({ id }) => {
        const result = await DbEmployees.create(this._args).find({ pKey: id });

        return this.mapResult(result, (employee) => ({
          employee: nonNullish(employee) ? this.#encodeResponse(employee) : employee,
        }));
      },
    });
  }

  #registerCreateEmployee() {
    this.registerTool({
      title: "create_employee",
      annotations: WRITE_TOOL,
      description:
        "Creates an employee of the organization. The number is assigned automatically. A residence category is required unless the nationality is CH. The civil status date is required unless the civil status is single or unknown, in which case it must be empty. The withholding tax code is set only for employees subject to withholding tax.",
      inputSchema: z.strictObject({
        organizationId: ApiSchema.Organizations.OrganizationSchema.shape.id,
        values: ApiSchema.Employees.CreateEmployeeRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employees.CreateEmployeeResponseSchema),
      fn: async ({ organizationId, values }) => {
        const result = await DbCollectionEmployees.create({
          ...this._args,
          foreignKeyId: organizationId,
        }).insert({ values });

        return this.mapResult(result, (employee) => ({
          employee: this.#encodeResponse(employee),
        }));
      },
    });
  }

  #registerUpdateEmployee() {
    this.registerTool({
      title: "update_employee",
      annotations: UPDATE_TOOL,
      description:
        "Updates an employee of the organization. A residence category is required unless the nationality is CH. The civil status date is required unless the civil status is single or unknown, in which case it must be empty. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        values: ApiSchema.Employees.UpdateEmployeeRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employees.UpdateEmployeeResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbEmployees.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (employee) => ({
          employee: this.#encodeResponse(employee),
        }));
      },
    });
  }

  #registerDeleteEmployee() {
    this.registerTool({
      title: "delete_employee",
      annotations: DELETE_TOOL,
      description:
        "Deletes an employee of the organization with their employments and bank accounts. An employee with payslips cannot be deleted.",
      inputSchema: z.strictObject({
        id: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Employees.GetEmployeeResponseSchema),
      fn: async ({ id }) => {
        const result = await DbEmployees.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (employee) => ({
          employee: nonNullish(employee) ? this.#encodeResponse(employee) : employee,
        }));
      },
    });
  }
}
