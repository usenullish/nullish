import { CallerType, type PostgresDbInstance } from "@usenullish/nullish-schema/db";
import { sql } from "drizzle-orm";
import type { PgMaterializedView } from "drizzle-orm/pg-core/view";
import { type Nullable, tryCatch } from "@usenullish/nullish-common";
import { getMaterializedViewConfig } from "drizzle-orm/pg-core";
import type { Records } from "@usenullish/nullish-schema/records";
import type { Tx } from "../types";

type UserId = Records["Auth"]["Users"]["Select"]["id"];
type ApprovalId = Records["Chat"]["Approvals"]["Select"]["id"];

export type DbCaller =
  | { type: CallerType.USER }
  | { type: CallerType.ASSISTANT; approvalId: Nullable<ApprovalId> };

export interface DbUserContextArgs {
  db: PostgresDbInstance;
  userId: UserId;
  caller?: DbCaller;
}

export abstract class DbUserContext {
  readonly #db: PostgresDbInstance;
  readonly #userId: UserId;
  readonly #caller: DbCaller;

  protected constructor({ db, userId, caller = { type: CallerType.USER } }: DbUserContextArgs) {
    this.#db = db;
    this.#userId = userId;
    this.#caller = caller;
  }

  protected async _withAuth<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    return await this.#db.transaction<T>(async (tx) => {
      await tx.execute(sql`SET LOCAL ROLE authenticated_user`);
      await tx.execute(sql`SELECT auth.set_current_user_id(${this.#userId})`);

      return await this.#withCaller({ tx, fn });
    });
  }

  async #withCaller<T>({ tx, fn }: { tx: Tx; fn: (tx: Tx) => Promise<T> }): Promise<T> {
    await tx.execute(sql`SELECT auth.set_current_caller(${this.#caller.type})`);

    if (this.#caller.type === CallerType.ASSISTANT) {
      await tx.execute(sql`SELECT chat.set_current_approval_id(${this.#caller.approvalId})`);
    }

    return await fn(tx);
  }

  protected async _withRefresh<T>({
    fn,
    view,
  }: {
    fn: () => Promise<T>;
    view: PgMaterializedView;
  }): Promise<T> {
    const refresh = async () => {
      return await tryCatch(async () => {
        await this.#db.execute(sql`REFRESH MATERIALIZED VIEW CONCURRENTLY ${view};`);
      });
    };

    const triggerRefresh = async () => {
      const result = await refresh();

      if (result.status === "error") {
        const viewName = getMaterializedViewConfig(view).name;

        // TODO: better logging?
        console.error(`Failed background refresh for view "${viewName}":`, result.err);
      }
    };

    const result = await fn();

    // Only refreshes on success
    void triggerRefresh();

    return result;
  }
}
