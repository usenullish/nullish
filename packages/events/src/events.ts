import type { Result } from "@usenullish/nullish-common";
import type { JoinOrganizationArgs, JoinedChannel } from "@usenullish/nullish-schema/events";
import type * as z from "zod";
import type { Listener } from "./listeners/_listener";
import type { Streamer } from "./listeners/_streamer";
import type { Subscribers } from "./listeners/_subscribers";

export class EventsError extends Error {}

export interface EventsArgs<StreamEvent> {
  streamer: Streamer<StreamEvent>;
  listeners: Listener<z.ZodType>[];
  subscribers: Subscribers;
}

export abstract class Events<StreamEvent> {
  readonly #streamer: Streamer<StreamEvent>;
  readonly #listeners: Listener<z.ZodType>[];
  readonly #subscribers: Subscribers;

  protected constructor({ streamer, listeners, subscribers }: EventsArgs<StreamEvent>) {
    this.#streamer = streamer;
    this.#listeners = listeners;
    this.#subscribers = subscribers;
  }

  async join({
    channel,
    userId,
  }: JoinOrganizationArgs): Promise<Result<JoinedChannel<StreamEvent>>> {
    const asserted = await this._assertJoin({ channel, userId });

    if (asserted.status === "error") {
      return asserted;
    }

    const stream = ({ signal }: { signal: AbortSignal }) =>
      this.#stream({ channel, userId, signal });

    return { status: "success", result: { stream } };
  }

  async *#stream({
    channel,
    userId,
    signal,
  }: JoinOrganizationArgs & { signal: AbortSignal }): AsyncGenerator<StreamEvent> {
    const subscriber = this.#subscribers.add({ channel, userId });

    try {
      yield* this.#streamer.stream({
        channel,
        signals: [signal, subscriber.controller.signal],
      });
    } finally {
      this.#subscribers.remove(subscriber);
    }
  }

  protected abstract _assertJoin(args: JoinOrganizationArgs): Promise<Result<void>>;

  async close(): Promise<void> {
    this.#streamer.close();
    await Promise.all(this.#listeners.map((listener) => listener.close()));
  }
}
