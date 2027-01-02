import type { DbCollectionStore } from "@usenullish/nullish-engine";
import { ChangeWageService, DbCollectionWages, DbWages } from "@usenullish/nullish-engine/payroll";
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

type SelectWages = Records["Payroll"]["Wages"]["Select"];

export class McpToolsWages extends McpTools {
  private constructor(args: McpToolsInitArgs) {
    super(args);
  }

  static create(args: McpToolsInitArgs): McpToolsWages {
    return new this(args);
  }

  override registerReadOnlyTools() {
    this.#registerListWages();
    this.#registerGetWage();
  }

  override registerWriteTools() {
    this.#registerCreateWage();
    this.#registerChangeWage();
    this.#registerUpdateWage();
    this.#registerDeleteWage();
  }

  #encodeResponse = (wage: SelectWages) =>
    encodeWithCodecs({
      schema: ApiSchema.Wages.WageResponseSchema,
      value: wage,
    });

  #registerListWages() {
    this.registerTool({
      title: "list_wages",
      annotations: READ_ONLY_TOOL,
      description:
        "Returns the wages of an employment (its recurring salary): each a wage type, a quantity and a unit price in a currency, valid from a date, e.g. the monthly salary 1 × CHF 6,000 or the child allowance 2 × CHF 215. A raise is a new wage. Returns all the wages, or with year only those covering any day of that year, e.g. year 2025.",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        query: CommonSchema.Query.ListQuerySchema,
        filters: ApiSchema.Wages.GetWagesFiltersSchema.optional(),
      }),
      outputSchema: toJsonSchema(ApiSchema.Wages.GetWagesResponseSchema),
      fn: async ({ employmentId, query, filters }) => {
        const store: Pick<
          DbCollectionStore<SelectWages, never, string, Records["Payroll"]["Wages"]["Filter"]>,
          "list"
        > = DbCollectionWages.create({
          ...this._args,
          foreignKeyId: employmentId,
        });

        const result = await store.list({ ...query, filters });

        return this.mapResult(result, (value) =>
          encodeWithCodecs({
            schema: ApiSchema.Wages.GetWagesResponseSchema,
            value,
          }),
        );
      },
    });
  }

  #registerGetWage() {
    this.registerTool({
      title: "get_wage",
      annotations: READ_ONLY_TOOL,
      description: "Returns a wage of an employment by its ID.",
      inputSchema: z.strictObject({
        id: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Wages.GetWageResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWages.create(this._args).find({ pKey: id });

        return this.mapResult(result, (wage) => ({
          wage: nonNullish(wage) ? this.#encodeResponse(wage) : wage,
        }));
      },
    });
  }

  #registerCreateWage() {
    this.registerTool({
      title: "create_wage",
      annotations: WRITE_TOOL,
      description:
        "Adds a wage to an employment, e.g. the monthly salary or the child allowance. The wages of the same wage type cannot overlap: end the current one the day before first, or use change_wage. Wages over the same dates share one currency. The generated wage types (AHV, ALV, NBU, KTG and BVG contributions) cannot be used. Refused while a draft payslip covers its dates. Its recurrence must be one of the recurrences of its wage type (see list_wage_type_summaries): monthly (every month, prorated by its days), yearly (once a year, in December or on the last payslip of an employment ending before, prorated by its days in the year within the employment, e.g. a 13th salary starting with the employment, not in December) or one_time (in full, once, with endOn equal to startOn).",
      inputSchema: z.strictObject({
        employmentId: ApiSchema.Employments.GetEmploymentsRequestSchema.shape.id,
        values: ApiSchema.Wages.CreateWageRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Wages.CreateWageResponseSchema),
      fn: async ({ employmentId, values }) => {
        const result = await DbCollectionWages.create({
          ...this._args,
          foreignKeyId: employmentId,
        }).insert({ values });

        return this.mapResult(result, (wage) => ({
          wage: this.#encodeResponse(wage),
        }));
      },
    });
  }

  #registerChangeWage() {
    this.registerTool({
      title: "change_wage",
      annotations: DESTRUCTIVE_TOOL,
      description:
        "Changes a wage of an employment from a date, e.g. a raise: ends the wage the day before and adds a new wage of the same wage type from that date, without an end. The date must be after the start of the wage. Refused while a draft payslip covers the change.",
      inputSchema: z.strictObject({
        wageId: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
        values: ApiSchema.WagesChange.ChangeWageRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.WagesChange.ChangeWageResponseSchema),
      fn: async ({ wageId, values }) => {
        const result = await ChangeWageService.create({ ...this._args, wageId }).change({
          values,
        });

        return this.mapResult(result, (wage) => ({
          wage: this.#encodeResponse(wage),
        }));
      },
    });
  }

  #registerUpdateWage() {
    this.registerTool({
      title: "update_wage",
      annotations: UPDATE_TOOL,
      description:
        "Updates a wage of an employment. Refused while a draft payslip covers its dates. The current version must be provided for optimistic locking.",
      inputSchema: z.strictObject({
        id: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
        values: ApiSchema.Wages.UpdateWageRequestSchema,
      }),
      outputSchema: toJsonSchema(ApiSchema.Wages.UpdateWageResponseSchema),
      fn: async ({ id, values }) => {
        const result = await DbWages.create(this._args).update({ values, pKey: id });

        return this.mapResult(result, (wage) => ({
          wage: this.#encodeResponse(wage),
        }));
      },
    });
  }

  #registerDeleteWage() {
    this.registerTool({
      title: "delete_wage",
      annotations: DELETE_TOOL,
      description:
        "Deletes a wage of an employment. Refused while a draft payslip covers its dates.",
      inputSchema: z.strictObject({
        id: ApiSchema.Wages.GetWagesRequestSchema.shape.id,
      }),
      outputSchema: toJsonSchema(ApiSchema.Wages.GetWageResponseSchema),
      fn: async ({ id }) => {
        const result = await DbWages.create(this._args).delete({ pKey: id });

        return this.mapResult(result, (wage) => ({
          wage: nonNullish(wage) ? this.#encodeResponse(wage) : wage,
        }));
      },
    });
  }
}
