import type { DbCollectionStore } from "@usenullish/nullish-engine";
import {
  DbCollectionEmployeeBankRelations,
  DbEmployeeBankRelations,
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

type SelectBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Select"];
type FilterBankRelations = Records["Payroll"]["EmployeeBankRelations"]["Filter"];

export class McpToolsEmployeeBankRelations extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsEmployeeBankRelations {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListEmployeeBankRelations();
    this.#registerGetEmployeeBankRelation();
  }

  override registerWriteTools() {
    this.#registerCreateEmployeeBankRelation();
    this.#registerUpdateEmployeeBankRelation();
    this.#registerDeleteEmployeeBankRelation();
  }

  #encodeResponse = (bankRelation: SelectBankRelations) =>
    encodeWithCodecs({
      schema: ApiSchema.EmployeeBankRelations.EmployeeBankRelationResponseSchema,
      value: bankRelation,
    });

  #registerListEmployeeBankRelations() {
    this.registerTool({
      title: "list_employee_bank_relations",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the active bank account of an employee, the one the salary is paid to. Include the disabled ones, kept for the payslips that were paid to them, with includeDisabled.",
      inputSchema: z.strictObject({
        employeeId: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsResponseSchema,
      ),
      fn: async ({ employeeId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<SelectBankRelations, never, string, FilterBankRelations>,
          "list"
        > = DbCollectionEmployeeBankRelations.create({
          ...this._args,
          foreignKeyId: employeeId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetEmployeeBankRelation() {
    this.registerTool({
      title: "get_employee_bank_relation",
      annotations: READ_ONLY_TOOL,
      description: "Returns a bank account of an employee by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbEmployeeBankRelations.create(this._args).find({ pKey: id });

        return this.mapResult(result, (bankRelation) => ({
          bankRelation: nonNullish(bankRelation)
            ? this.#encodeResponse(bankRelation)
            : bankRelation,
        }));
      },
    });
  }

  #registerCreateEmployeeBankRelation() {
    this.registerTool({
      title: "create_employee_bank_relation",
      annotations: WRITE_TOOL,
      description:
        "Adds a bank account to an employee, the one their salary is paid to. An employee has at most one active account: disable it first. The account holder is set only when it is not the employee, e.g. a joint account.",
      inputSchema: z.strictObject({
        employeeId: ApiSchema.Employees.GetEmployeesRequestSchema.shape.id,
        values: ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmployeeBankRelations.CreateEmployeeBankRelationResponseSchema,
      ),
      fn: async ({ employeeId, values }) => {
        const result = await DbCollectionEmployeeBankRelations.create({
          ...this._args,
          foreignKeyId: employeeId,
        }).insert({ values });

        return this.mapResult(result, (bankRelation) => ({
          bankRelation: this.#encodeResponse(bankRelation),
        }));
      },
    });
  }

  #registerUpdateEmployeeBankRelation() {
    this.registerTool({
      title: "update_employee_bank_relation",
      annotations: UPDATE_TOOL,
      description:
        "Updates a bank account of an employee, or disables it by setting disabledAt when the employee changes banks. An account used by an issued payslip can only be disabled. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsRequestSchema.shape.id,
        values: ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationRequestSchema,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmployeeBankRelations.UpdateEmployeeBankRelationResponseSchema,
      ),
      fn: async ({ id, values }) => {
        const result = await DbEmployeeBankRelations.create(this._args).update({
          values,
          pKey: id,
        });

        return this.mapResult(result, (bankRelation) => ({
          bankRelation: this.#encodeResponse(bankRelation),
        }));
      },
    });
  }

  #registerDeleteEmployeeBankRelation() {
    this.registerTool({
      title: "delete_employee_bank_relation",
      annotations: DELETE_TOOL,
      description:
        "Deletes a bank account of an employee. An account used by a payslip cannot be deleted: disable it instead.",
      inputSchema: z.strictObject({
        id: ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationsRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(
        ApiSchema.EmployeeBankRelations.GetEmployeeBankRelationResponseSchema,
      ),
      fn: async ({ id }) => {
        const result = await DbEmployeeBankRelations.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (bankRelation) => ({
          bankRelation: nonNullish(bankRelation)
            ? this.#encodeResponse(bankRelation)
            : bankRelation,
        }));
      },
    });
  }
}
