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

type SelectPayslipJournal = Records["Payroll"]["PayslipJournal"]["Select"];
type InsertPayslipJournal = Records["Payroll"]["PayslipJournal"]["Insert"];
type PayslipJournalSortField = DbRecordsSortField<Db["Payroll"]["PayslipJournal"]>;

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbCollectionPayslipJournal
  extends DbCollectionRecordsById<Db["Payroll"]["PayslipJournal"], SelectOrganizations["id"]>
  implements DbCollectionStore<SelectPayslipJournal, InsertPayslipJournal, PayslipJournalSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super({
      ...args,
      table: DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema,
      foreignKeyColumn: DbSchema.Payroll.PayslipJournal.PayslipJournalEntriesSchema.organizationId,
    });
  }

  static create(
    args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>,
  ): DbCollectionPayslipJournal {
    return new this(args);
  }

  list(
    args: DbListWithCountArgs<PayslipJournalSortField>,
  ): Promise<Result<DbListResult<SelectPayslipJournal>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Payroll.PayslipJournalSchema.SelectPayslipJournalEntriesSchema,
      ...args,
    });
  }

  async insert(_args: { values: InsertPayslipJournal }): Promise<Result<SelectPayslipJournal>> {
    return {
      status: "error",
      err: new EngineError("Inserting payslip journal entries is not supported."),
    };
  }
}
