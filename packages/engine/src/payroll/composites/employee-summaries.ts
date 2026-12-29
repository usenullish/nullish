import { DbUserContext } from "@usenullish/nullish-db";
import { isArrayAtLeastOne, isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListResult, DbListWithCountArgs } from "../../store";
import { parseCount, parseQueryArgs } from "../../_query/helpers";
import { loadEmployeeSummaries } from "../_helpers/employee-summaries";
import { countEmployees, listEmployees } from "../_helpers/employees";

type EmployeeSummary = Composites["EmployeeSummaries"]["Select"];
type FilterEmployeeSummaries = Composites["EmployeeSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionEmployeeSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.Employees.EmployeesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionEmployeeSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
    count,
  }: DbListWithCountArgs<string, FilterEmployeeSummaries>): Promise<
    Result<DbListResult<EmployeeSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Employees.EmployeesSchema,
        pKey: DbSchema.Payroll.Employees.EmployeesSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.EmployeeSummariesSchema.FilterEmployeeSummariesSchema.parse(filters);

      const { mode: countMode } = parseCount(count);

      const args = { organizationId: this.#organizationId, filters: parsedFilters };

      return await this._withAuth<DbListResult<EmployeeSummary>>(async (tx) => {
        const employees = await listEmployees({ tx, ...args, ...queryArgs });

        const data = isArrayAtLeastOne(employees)
          ? await loadEmployeeSummaries({ tx, employees })
          : [];

        if (countMode !== "exact") {
          return { data };
        }

        const total = await countEmployees({ tx, ...args });

        return { data, pagination: { total } };
      });
    });
  }
}
