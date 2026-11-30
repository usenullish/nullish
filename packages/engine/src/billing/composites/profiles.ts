import { type Option, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext } from "@usenullish/nullish-db";
import { DbSchema, queryArgsSchema } from "@usenullish/nullish-schema/db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import { getColumns } from "drizzle-orm";
import type {
  DbCollectionStore,
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbListArgs,
  DbListResult,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import {
  deleteProfile,
  findProfileById,
  insertProfile,
  listProfiles,
  updateProfile,
} from "../_helpers/profiles";
import type { DbRecordsSortField } from "../../_records/records";
import { parseQueryArgs } from "../../_query/helpers";

type SelectProfiles = Composites["Profiles"]["Select"];
type InsertProfiles = Composites["Profiles"]["Insert"];
type UpdateProfiles = Composites["Profiles"]["Update"];

type ProfilesSortField = DbRecordsSortField<typeof DbSchema.Billing.Profiles.ProfilesSchema>;

type SelectClients = Records["Billing"]["Clients"]["Select"];

export class DbProfiles
  extends DbUserContext
  implements
    DbStore<SelectProfiles, SelectProfiles["profile"]["id"], UpdateProfiles>,
    DbDeletableStore<SelectProfiles, SelectProfiles["profile"]["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbProfiles {
    return new this(args);
  }

  find({
    pKey: id,
  }: {
    pKey: SelectProfiles["profile"]["id"];
  }): Promise<Result<Option<SelectProfiles>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<SelectProfiles>>(async (tx) => {
        return await findProfileById({ tx, id });
      });
    });
  }

  delete({
    pKey: profileId,
  }: {
    pKey: SelectProfiles["profile"]["id"];
  }): Promise<Result<Option<SelectProfiles>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<SelectProfiles>>(async (tx) => {
        return await deleteProfile({ tx, profileId });
      });
    });
  }

  update({
    values,
    pKey: profileId,
  }: {
    values: UpdateProfiles;
    pKey: SelectProfiles["profile"]["id"];
  }): Promise<Result<SelectProfiles>> {
    return tryCatch(async () => {
      return await this._withAuth<SelectProfiles>(async (tx) => {
        return await updateProfile({ tx, profileId, values });
      });
    });
  }
}

export class DbCollectionProfiles
  extends DbUserContext
  implements DbCollectionStore<SelectProfiles, InsertProfiles, ProfilesSortField>
{
  readonly #clientId: SelectClients["id"];
  readonly #queryArgsSchema = queryArgsSchema(
    Object.keys(getColumns(DbSchema.Billing.Profiles.ProfilesSchema)) as [
      ProfilesSortField,
      ...ProfilesSortField[],
    ],
  );

  private constructor(args: DbCollectionStoreInitArgs<SelectClients["id"]>) {
    super(args);

    this.#clientId = args.foreignKeyId;
  }

  static create(args: DbCollectionStoreInitArgs<SelectClients["id"]>): DbCollectionProfiles {
    return new this(args);
  }

  list({
    pagination,
    sort,
  }: DbListArgs<ProfilesSortField>): Promise<Result<DbListResult<SelectProfiles>>> {
    return tryCatch(async () => {
      const queryArgs = parseQueryArgs({
        args: { pagination, sort },
        schema: this.#queryArgsSchema,
        table: DbSchema.Billing.Profiles.ProfilesSchema,
        pKey: DbSchema.Billing.Profiles.ProfilesSchema.id,
      });

      return await this._withAuth<DbListResult<SelectProfiles>>(async (tx) => {
        const data = await listProfiles({ tx, clientId: this.#clientId, ...queryArgs });

        return { data };
      });
    });
  }

  insert({ values }: { values: InsertProfiles }): Promise<Result<SelectProfiles>> {
    return tryCatch(async () => {
      return await this._withAuth<SelectProfiles>(async (tx) => {
        return await insertProfile({ tx, clientId: this.#clientId, values });
      });
    });
  }
}
