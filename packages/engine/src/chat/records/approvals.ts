import type { Option, Result } from "@usenullish/nullish-common";
import { type Db, DbSchema } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type { DbStore, DbStoreInitArgs } from "../../store";
import { DbRecordsById } from "../../_records/records-by-id";

type SelectApprovals = Records["Chat"]["Approvals"]["Select"];
type UpdateApprovals = Records["Chat"]["Approvals"]["Update"];

export class DbApprovals
  extends DbRecordsById<Db["Chat"]["Approvals"]>
  implements DbStore<SelectApprovals, SelectApprovals["id"], UpdateApprovals>
{
  private constructor(args: DbStoreInitArgs) {
    super({ ...args, table: DbSchema.Chat.Approvals.ApprovalsSchema });
  }

  static create(args: DbStoreInitArgs): DbApprovals {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectApprovals["id"] }): Promise<Result<Option<SelectApprovals>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateApprovals, "version"> & Partial<Omit<UpdateApprovals, "version">>;
    pKey: SelectApprovals["id"];
  }): Promise<Result<SelectApprovals>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Chat.ApprovalsSchema.SelectApprovalsSchema,
    });
  }
}
