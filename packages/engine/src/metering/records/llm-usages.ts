import type { Result } from "@usenullish/nullish-common";
import { DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbListArgs, DbListResult, DbStoreInitArgs } from "../../store";
import type { DbRecordsSortField } from "../../_records/records";
import { DbReadonlyRecords } from "../../_records/readonly-records";

type SelectLlmUsages = Records["Metering"]["LlmUsages"]["Select"];

type LlmUsagesTable = typeof DbSchema.Metering.LlmUsages.LlmUsagesSchema;
type LlmUsagesSortField = DbRecordsSortField<LlmUsagesTable>;

export class DbLlmUsages extends DbReadonlyRecords<"id", LlmUsagesTable> {
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Metering.LlmUsages.LlmUsagesSchema,
      pKey: "id",
    });
  }

  static create(args: DbStoreInitArgs): DbLlmUsages {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<LlmUsagesSortField>): Promise<Result<DbListResult<SelectLlmUsages>>> {
    return this._query({
      schema: RecordsSchema.Metering.LlmUsagesSchema.SelectLlmUsagesSchema,
      pagination,
      sort,
    });
  }
}
