import { DbUserContext } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records } from "@usenullish/nullish-schema/records";
import { type Composites } from "@usenullish/nullish-schema/composites";
import { getColumns } from "drizzle-orm";
import type { DbCollectionStoreInitArgs, DbListArgs, DbListResult } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import { listWageTypeSummaries } from "../_helpers/wage-type-summaries";

type WageTypeSummary = Composites["WageTypeSummaries"]["Select"];
type FilterWageTypeSummaries = Composites["WageTypeSummaries"]["Filter"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionWageTypeSummaries extends DbUserContext {
  readonly #organizationId: SelectOrganizations["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Payroll.WageTypes.WageTypesSchema)) as [string, ...string[]],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#organizationId = args.foreignKeyId;
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionWageTypeSummaries {
    return new this(args);
  }

  list({
    pagination,
    sort,
    filters,
  }: DbListArgs<string, FilterWageTypeSummaries>): Promise<Result<DbListResult<WageTypeSummary>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Payroll.WageTypes.WageTypesSchema,
        pKey: DbSchema.Payroll.WageTypes.WageTypesSchema.id,
      });

      return await this._withAuth<DbListResult<WageTypeSummary>>(async (tx) => {
        const data = await listWageTypeSummaries({
          tx,
          organizationId: this.#organizationId,
          filters,
          ...queryArgs,
        });

        return { data };
      });
    });
  }
}
