import { type Option, tryCatchSync } from "@usenullish/nullish-common";
import type { DbInstance } from "@usenullish/nullish-db";
import type { NotificationChannel } from "@usenullish/nullish-schema/db";
import type * as z from "zod";

export interface ListenerArgs {
  db: DbInstance;
}

export abstract class Listener<PayloadSchema extends z.ZodType> {
  readonly #db: DbInstance;
  readonly #channel: NotificationChannel;
  readonly #payloadSchema: PayloadSchema;

  #subscription: Option<Bun.SQL.ListenSubscription>;

  protected constructor({
    db,
    channel,
    payloadSchema,
  }: ListenerArgs & {
    channel: NotificationChannel;
    payloadSchema: PayloadSchema;
  }) {
    this.#db = db;
    this.#channel = channel;
    this.#payloadSchema = payloadSchema;
  }

  protected abstract notify(payload: z.infer<PayloadSchema>): void;

  async listen(): Promise<void> {
    this.#subscription = await this.#db.listen({
      channel: this.#channel,
      onNotify: this.#onNotify,
    });
  }

  async close(): Promise<void> {
    await this.#subscription?.unlisten();
  }

  #onNotify = (payload: string): void => {
    const result = tryCatchSync(() => {
      this.notify(this.#payloadSchema.parse(JSON.parse(payload)));
    });

    if (result.status === "error") {
      console.error(result.err);
    }
  };
}
