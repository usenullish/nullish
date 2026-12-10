import { type Option, type Result, tryCatch } from "@usenullish/nullish-common";
import { DbUserContext } from "@usenullish/nullish-db";
import type { Composites } from "@usenullish/nullish-schema/composites";
import type { Records } from "@usenullish/nullish-schema/records";
import type {
  DbCollectionStoreInitArgs,
  DbDeletableStore,
  DbStore,
  DbStoreInitArgs,
} from "../../store";
import {
  deleteWageType,
  findWageTypeById,
  insertWageType,
  updateWageType,
} from "../_helpers/wage-types";

type SelectWageType = Composites["WageTypes"]["Select"];
type InsertWageType = Composites["WageTypes"]["Insert"];
type UpdateWageType = Composites["WageTypes"]["Update"];

type SelectOrganizations = Records["Core"]["Organizations"]["Select"];

export class DbWageTypes
  extends DbUserContext
  implements
    DbStore<SelectWageType, SelectWageType["id"], UpdateWageType>,
    DbDeletableStore<SelectWageType, SelectWageType["id"]>
{
  private constructor(args: DbStoreInitArgs) {
    super(args);
  }

  static create(args: DbStoreInitArgs): DbWageTypes {
    return new this(args);
  }

  find({ pKey: id }: { pKey: SelectWageType["id"] }): Promise<Result<Option<SelectWageType>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<SelectWageType>>(async (tx) => {
        return await findWageTypeById({ tx, id });
      });
    });
  }

  update({
    values,
    pKey: id,
  }: {
    values: UpdateWageType;
    pKey: SelectWageType["id"];
  }): Promise<Result<SelectWageType>> {
    return tryCatch(async () => {
      return await this._withAuth<SelectWageType>(async (tx) => {
        return await updateWageType({ tx, id, values });
      });
    });
  }

  delete({ pKey: id }: { pKey: SelectWageType["id"] }): Promise<Result<Option<SelectWageType>>> {
    return tryCatch(async () => {
      return await this._withAuth<Option<SelectWageType>>(async (tx) => {
        return await deleteWageType({ tx, id });
      });
    });
  }
}

export class DbCollectionWageTypes extends DbUserContext {
  readonly #foreignKeyId: SelectOrganizations["id"];

  private constructor(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>) {
    super(args);

    this.#foreignKeyId = args.foreignKeyId;
  }

  static create(args: DbCollectionStoreInitArgs<SelectOrganizations["id"]>): DbCollectionWageTypes {
    return new this(args);
  }

  insert({ values }: { values: InsertWageType }): Promise<Result<SelectWageType>> {
    return tryCatch(async () => {
      return await this._withAuth<SelectWageType>(async (tx) => {
        return await insertWageType({ tx, organizationId: this.#foreignKeyId, values });
      });
    });
  }
}
