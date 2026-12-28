import { nonNullish, type Nullish } from "@usenullish/nullish-common";
import type { DbNotification } from "@usenullish/nullish-schema/db";
import { sql } from "drizzle-orm";
import type { Tx } from "../types";
import { DbUserContext, type DbUserContextArgs } from "./user-context";

export interface DbUserStreamContextArgs extends DbUserContextArgs {
  streamId?: Nullish<DbNotification["Core"]["StreamId"]>;
}

export abstract class DbUserStreamContext extends DbUserContext {
  readonly #streamId: Nullish<DbNotification["Core"]["StreamId"]>;

  protected constructor({ streamId, ...rest }: DbUserStreamContextArgs) {
    super(rest);
    this.#streamId = streamId;
  }

  protected async _withAuthAndStream<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return await this._withAuth(async (tx) => {
      return await this.#withStream({ tx, fn });
    });
  }

  async #withStream<T>({ tx, fn }: { tx: Tx; fn: (tx: Tx) => Promise<T> }): Promise<T> {
    if (nonNullish(this.#streamId)) {
      await tx.execute(sql`SELECT core.set_current_stream_id(${this.#streamId})`);
    }

    return await fn(tx);
  }
}
