import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { DbCollectionEmployees } from "@usenullish/nullish-engine/payroll";
import type { Records } from "@usenullish/nullish-schema/records";
import { ApiSchema, CommonSchema } from "@usenullish/nullish-schema/server";
import { encodeWithCodecs } from "@usenullish/nullish-common";
import * as z from "zod";
import { toJsonSchema } from "../types/json-response";
import { READ_ONLY_TOOL, McpTools, type McpToolsInitArgs } from "./_tools";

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
  }

  override registerWriteTools() {}

  #registerListEmployees() {
    this.registerTool({
      title: "list_employees",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the employees of an organization: their number, name, social insurance number (AHV), birth date, nationality, civil status, residence category, address and contact. Search the last name, the first name and the social insurance number.",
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
}
