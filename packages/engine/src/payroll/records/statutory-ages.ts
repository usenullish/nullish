import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext, selectMany } from "@usenullish/nullish-db";
import { type Db, DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { getColumns } from "drizzle-orm";
import type { DbListArgs, DbListResult, DbStoreInitArgs } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import type { DbRecordsSortField } from "../../_records/records";

type SelectStatutoryAges = Records["Payroll"]["StatutoryAges"]["Select"];
type StatutoryAgesSortField = DbRecordsSortField<Db["Payroll"]["StatutoryAges"]>;

const statutoryAges = DbSchema.Payroll.StatutoryAges.StatutoryAgesSchema;

export class DbStatutoryAges extends DbUserContext {
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(statutoryAges)) as [StatutoryAgesSortField, ...StatutoryAgesSortField[]],
  );

  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbStatutoryAges {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<StatutoryAgesSortField>): Promise<Result<DbListResult<SelectStatutoryAges>>> {
    return tryCatch(async () => {
      const { orderBy, pagination: queryPagination } = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: statutoryAges,
        pKey: statutoryAges.id,
      });

      return await this._withAuth<DbListResult<SelectStatutoryAges>>(async (tx) => {
        const data = await selectMany({
          tx,
          table: statutoryAges,
          schema: RecordsSchema.Payroll.StatutoryAgesSchema.SelectStatutoryAgesSchema,
          orderBy,
          pagination: queryPagination,
        });

        return { data };
      });
    });
  }
}
