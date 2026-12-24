import { EventEmitter, on } from "node:events";
import type { Nullable } from "@usenullish/nullish-common";
import type { JoinArgs } from "@usenullish/nullish-schema/events";

export abstract class Streamer<StreamEvent> {
  // Max listeners is not a hard limit and setting it to Infinity (or 0)
  // silence potential overflow. We implement guards elsewhere.
  readonly #emitter = new EventEmitter().setMaxListeners(0);
  readonly #controller = new AbortController();

  protected _notify({
    channel,
    event,
    source,
  }: {
    channel: string;
    event: StreamEvent;
    source: Nullable<JoinArgs["streamId"]>;
  }): void {
    this.#emitter.emit(channel, event, source);
  }

  async *stream({
    channel,
    streamId,
    signal: subscriberSignal,
  }: Pick<JoinArgs, "channel" | "streamId"> & {
    signal: AbortSignal;
  }): AsyncGenerator<StreamEvent> {
    const signal = AbortSignal.any([subscriberSignal, this.#controller.signal]);

    try {
      for await (const [event, source] of on(this.#emitter, channel, { signal })) {
        // We do not broadcast the message to the source - e.g. we do not send a message
        // to a browser that used a form to create data because it revalidates on its own.
        if (source !== streamId) {
          yield event;
        }
      }
    } catch (err: unknown) {
      if (!signal.aborted) {
        throw err;
      }
    }
  }

  close(): void {
    this.#controller.abort();
  }
}
