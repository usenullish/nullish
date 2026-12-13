import { DbUserContext } from "@usenullish/nullish-db";
import { isArrayAtLeastOne, isNullish, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Records } from "@usenullish/nullish-schema/records";
import { type Composites, CompositesSchema } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listEmployments, loadInsuranceSummaries } from "../_helpers/insurance-summaries";

type InsuranceSummary = Composites["InsuranceSummaries"]["Select"];
type FilterInsuranceSummaries = Composites["InsuranceSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionInsuranceSummaries extends DbUserContext {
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
  ): DbCollectionInsuranceSummaries {
    return new this(args);
  }

  list({
    filters,
    pagination,
    sort,
  }: DbListArgs<string, FilterInsuranceSummaries>): Promise<
    Result<DbListResult<InsuranceSummary>>
  > {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.Employees.EmployeesSchema,
        pKey: DbSchema.Payroll.Employments.EmploymentsSchema.id,
      });

      const parsedFilters = isNullish(filters)
        ? undefined
        : CompositesSchema.InsuranceSummariesSchema.FilterInsuranceSummariesSchema.parse(filters);

      return await this._withAuth<DbListResult<InsuranceSummary>>(async (tx) => {
        const employments = await listEmployments({
          tx,
          organizationId: this.#organizationId,
          filters: parsedFilters,
          ...queryArgs,
        });

        if (!isArrayAtLeastOne(employments)) {
          return { data: [] };
        }

        const data = await loadInsuranceSummaries({
          tx,
          employments,
          validOn: parsedFilters?.validOn,
        });

        return { data };
      });
    });
  }
}
