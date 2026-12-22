import { EventEmitter, on } from "node:events";
import { type Option, tryCatchSync } from "@usenullish/nullish-common";
import type { DbAdminContext } from "@usenullish/nullish-db";
import type { EventChannel } from "@usenullish/nullish-schema/events";
import type * as z from "zod";

export interface ListenerArgs {
  db: DbAdminContext;
}

export abstract class Listener<PayloadSchema extends z.ZodType, StreamEvent> {
  readonly #db: DbAdminContext;
  readonly #channel: EventChannel;
  readonly #payloadSchema: PayloadSchema;

  readonly #emitter = new EventEmitter().setMaxListeners(0);
  readonly #controller = new AbortController();

  #subscription: Option<Bun.SQL.ListenSubscription>;

  protected constructor({
    db,
    channel,
    payloadSchema,
  }: ListenerArgs & {
    channel: EventChannel;
    payloadSchema: PayloadSchema;
  }) {
    this.#db = db;
    this.#channel = channel;
    this.#payloadSchema = payloadSchema;
  }

  protected abstract dispatch(payload: z.infer<PayloadSchema>): {
    audience: string;
    event: StreamEvent;
  };

  protected async _listen(): Promise<void> {
    this.#subscription = await this.#db.listen({
      channel: this.#channel,
      onNotify: this.#onNotify,
    });
  }

  protected async *_subscribe({
    audience,
    signal: subscriberSignal,
  }: {
    audience: string;
    signal: AbortSignal;
  }): AsyncGenerator<StreamEvent> {
    const signal = AbortSignal.any([subscriberSignal, this.#controller.signal]);

    try {
      for await (const [event] of on(this.#emitter, audience, { signal })) {
        yield event;
      }
    } catch (err: unknown) {
      if (!signal.aborted) {
        throw err;
      }
    }
  }

  async stop(): Promise<void> {
    this.#controller.abort();
    await this.#subscription?.unlisten();
  }

  #onNotify = (payload: string): void => {
    const result = tryCatchSync(() => {
      const { audience, event } = this.dispatch(this.#payloadSchema.parse(JSON.parse(payload)));
      this.#emitter.emit(audience, event);
    });

    if (result.status === "error") {
      console.error(result.err);
    }
  };
}
