import type * as z from "zod";
import type { Listener } from "./listeners/_listener";
import type { Streamer } from "./listeners/_streamer";

export interface EventsArgs<EventsStreamer extends Streamer<unknown>> {
  streamer: EventsStreamer;
  listener: Listener<z.ZodType>;
}

export abstract class Events<EventsStreamer extends Streamer<unknown>> {
  readonly #streamer: EventsStreamer;
  readonly #listener: Listener<z.ZodType>;

  protected constructor({ streamer, listener }: EventsArgs<EventsStreamer>) {
    this.#streamer = streamer;
    this.#listener = listener;
  }

  get streamer(): EventsStreamer {
    return this.#streamer;
  }

  async close(): Promise<void> {
    this.#streamer.close();
    await this.#listener.close();
  }
}
