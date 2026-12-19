import type { Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbListWithCountArgs,
  DbListResult,
} from "../../store";
import { DbCollectionRecordsById } from "../../_records/collection-records-by-id";
import type { DbRecordsSortField } from "../../_records/records";
import { EngineError } from "../../errors";

type SelectBatchJournal = Records["Payroll"]["BatchJournal"]["Select"];
type InsertBatchJournal = Records["Payroll"]["BatchJournal"]["Insert"];
type BatchJournalSortField = DbRecordsSortField<Db["Payroll"]["BatchJournal"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionBatchJournal
  extends DbCollectionRecordsById<Db["Payroll"]["BatchJournal"], SelectOrganizations["id"]>
  implements DbCollectionStore<SelectBatchJournal, InsertBatchJournal, BatchJournalSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema,
      foreignKeyColumn: DbSchema.Payroll.BatchJournal.BatchJournalEntriesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionBatchJournal {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<BatchJournalSortField>,
  ): Promise<Result<DbListResult<SelectBatchJournal>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.BatchJournalSchema.SelectBatchJournalEntriesSchema,
      ...args,
    });
  }

  async insert(_args: { values: InsertBatchJournal }): Promise<Result<SelectBatchJournal>> {
    return {
      status: "error",
      err: new EngineError("Inserting batch journal entries is not supported."),
    };
  }
}
