import type { Option, Result } from "@usenullish/nullish-common";
import { type Db, DbSchema, type QueryArgs } from "@usenullish/nullish-schema/db";
import { type Records, RecordsSchema } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListResult,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import { DbChildCollectionRecordsById } from "../../_records/child-collection-records-by-id";
import { DbRecordsById } from "../../_records/records-by-id";
import type { DbRecordsSortField } from "../../_records/records";

type SelectProfiles = Records["Billing"]["Profiles"]["Select"];
type InsertProfiles = Records["Billing"]["Profiles"]["Insert"];
type UpdateProfiles = Records["Billing"]["Profiles"]["Update"];

type ProfilesSortField = DbRecordsSortField<Db["Billing"]["Profiles"]>;

type SelectClients = Records["Billing"]["Clients"]["Select"];

export class DbProfiles
  extends DbRecordsById<Db["Billing"]["Profiles"]>
  implements
    DbStore<SelectProfiles, SelectProfiles["id"], UpdateProfiles>,
    DbDeletableStore<SelectProfiles, SelectProfiles["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super({
      ...args,
      table: DbSchema.Billing.Profiles.ProfilesSchema,
    });
  }

  static create(args: DbStoreInitArgs): DbProfiles {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectProfiles["id"] }): Promise<Result<Option<SelectProfiles>>> {
    return this._queryOneById({
      id,
      schema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    });
  }

  delete({ pKey: id }: { pKey: SelectProfiles["id"] }): Promise<Result<Option<SelectProfiles>>> {
    return this._deleteAndReturnOneById({
      id,
      returningSchema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: Pick<UpdateProfiles, "version"> & Partial<Omit<UpdateProfiles, "version">>;
    pKey: SelectProfiles["id"];
  }): Promise<Result<SelectProfiles>> {
    return this._updateAndReturnOneById({
      id,
      values,
      returningSchema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    });
  }
}

export class DbCollectionProfiles
  extends DbChildCollectionRecordsById<Db["Billing"]["Profiles"], SelectClients["id"]>
  implements DbCollectionStore<SelectProfiles, InsertProfiles, ProfilesSortField>
{
  private constructor(args: DbCollectionStoreInitArgs<SelectClients["id"]>) {
    super({
      ...args,
      table: DbSchema.Billing.Profiles.ProfilesSchema,
      foreignKeyColumn: DbSchema.Billing.Profiles.ProfilesSchema.clientId,
      parentTable: DbSchema.Billing.Clients.ClientsSchema,
    });
  }

  static create(args: DbCollectionStoreInitArgs<SelectClients["id"]>): DbCollectionProfiles {
    return new this(args);
  }

  list(args: QueryArgs<ProfilesSortField>): Promise<Result<DbListResult<SelectProfiles>>> {
    return this._queryWithForeignKeyId({
      schema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
      ...args,
    });
  }

  insert({ values }: { values: InsertProfiles }): Promise<Result<SelectProfiles>> {
    return this.__insertWithForeignKeyId({
      values,
      returningSchema: RecordsSchema.Billing.ProfilesSchema.SelectProfilesSchema,
    });
  }
}
