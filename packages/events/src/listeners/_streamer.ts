import { EventEmitter, on } from "node:events";
import type { JoinOrganizationArgs } from "@usenullish/nullish-schema/events";

export abstract class Streamer<StreamEvent> {
  // Max listeners is not a hard limit and setting it to Infinity (or 0)
  // silence potential overflow. We implement guards elsewhere.
  readonly #emitter = new EventEmitter().setMaxListeners(0);
  readonly #controller = new AbortController();

  protected _broadcast({
    channel,
    event,
  }: {
    channel: JoinOrganizationArgs["channel"];
    event: StreamEvent;
  }): void {
    this.#emitter.emit(channel, event);
  }

  async *stream({
    channel,
    signal: subscriberSignal,
  }: Pick<JoinOrganizationArgs, "channel"> & {
    signal: AbortSignal;
  }): AsyncGenerator<StreamEvent> {
    const signal = AbortSignal.any([subscriberSignal, this.#controller.signal]);

    try {
      for await (const [event] of on(this.#emitter, channel, { signal })) {
        yield event;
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
