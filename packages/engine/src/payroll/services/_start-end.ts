import type { DbUserContextArgs, Tx } from "@usenullish/nullish-db";
import { type Result, tryCatch } from "@usenullish/nullish-common";
import type { LockStrength } from "drizzle-orm/pg-core";
import { ServiceContext } from "../../_service/service";

export abstract class StartEndService<
  TRecord extends { id: string },
  TValues extends { startOn: Date },
> extends ServiceContext {
  readonly #id: TRecord["id"];

  protected constructor({ id, ...rest }: DbUserContextArgs & { id: TRecord["id"] }) {
    super(rest);

    this.#id = id;
  }

  protected abstract _get(args: {
    tx: Tx;
    id: TRecord["id"];
    lock: LockStrength;
  }): Promise<TRecord>;

  protected abstract _updateEndOn(args: {
    tx: Tx;
    id: TRecord["id"];
    endOn: Date;
  }): Promise<TRecord>;

  protected abstract _insert(args: { tx: Tx; current: TRecord; values: TValues }): Promise<TRecord>;

  change({ values }: { values: TValues }): Promise<Result<TRecord>> {
    return tryCatch(async () => {
      return await this._withAuth(async (tx) => {
        // 1. Read the current row with a lock
        const current = await this._get({ tx, id: this.#id, lock: "no key update" });

        // 2. Update it's endOn date to the new startOn date minus one day
        await this._updateEndOn({ tx, id: current.id, endOn: this.#dayBefore(values.startOn) });

        // 3. Create the new value active as of today
        return await this._insert({ tx, current, values });
      });
    });
  }

  #dayBefore(date: Date): Date {
    const dayBefore = new Date(date);
    dayBefore.setUTCDate(dayBefore.getUTCDate() - 1);
    return dayBefore;
  }
}
