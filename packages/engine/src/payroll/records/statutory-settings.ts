import { type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext, selectMany } from "@usenullish/nullish-db";
import { type Db, DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import { getColumns } from "drizzle-orm";
import type { DbListArgs, DbListResult, DbStoreInitArgs } from "../../store";
import { parseQueryArgs } from "../../_query/helpers";
import type { DbRecordsSortField } from "../../_records/records";

type SelectStatutorySettings = Records["Payroll"]["StatutorySettings"]["Select"];
type StatutorySettingsSortField = DbRecordsSortField<Db["Payroll"]["StatutorySettings"]>;

const statutorySettings = DbSchema.Payroll.StatutorySettings.StatutorySettingsSchema;

export class DbStatutorySettings extends DbUserContext {
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(statutorySettings)) as [
      StatutorySettingsSortField,
      ...StatutorySettingsSortField[],
    ],
  );

  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbStatutorySettings {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<StatutorySettingsSortField>): Promise<
    Result<DbListResult<SelectStatutorySettings>>
  > {
    return tryCatch(async () => {
      const { orderBy, pagination: queryPagination } = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: statutorySettings,
        pKey: statutorySettings.id,
      });

      return await this._withAuth<DbListResult<SelectStatutorySettings>>(async (tx) => {
        const data = await selectMany({
          tx,
          table: statutorySettings,
          schema: RecordsSchema.Payroll.StatutorySettingsSchema.SelectStatutorySettingsSchema,
          orderBy,
          pagination: queryPagination,
        });

        return { data };
      });
    });
  }
}
