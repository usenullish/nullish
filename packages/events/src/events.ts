import type { Result } from "@usenullish/nullish-common";
import type { JoinArgs, JoinedChannel } from "@usenullish/nullish-schema/events";
import type * as z from "zod";
import type { Listener } from "./listeners/_listener";
import type { Streamer } from "./listeners/_streamer";

const MAX_STREAMS = 1000;
const MAX_STREAMS_PER_USER = 5;

export class EventsLimitError extends Error {}

export interface EventsArgs<StreamEvent> {
  streamer: Streamer<StreamEvent>;
  listener: Listener<z.ZodType>;
}

export abstract class Events<StreamEvent> {
  readonly #streamer: Streamer<StreamEvent>;
  readonly #listener: Listener<z.ZodType>;

  readonly #streamers = new Map<string, JoinArgs["userId"]>();

  protected constructor({ streamer, listener }: EventsArgs<StreamEvent>) {
    this.#streamer = streamer;
    this.#listener = listener;
  }

  async join({ channel, userId }: JoinArgs): Promise<Result<JoinedChannel<StreamEvent>>> {
    if (this.#isFull({ userId })) {
      return { status: "error", err: new EventsLimitError("Too many open streams") };
    }

    const id = crypto.randomUUID();
    this.#streamers.set(id, userId);

    const quit = () => {
      this.#streamers.delete(id);
    };

    const asserted = await this._assertJoin({ channel, userId });

    if (asserted.status === "error") {
      quit();
      return asserted;
    }

    const stream = ({ signal }: { signal: AbortSignal }) =>
      this.#streamer.stream({ channel, signal });

    return { status: "success", result: { stream, quit } };
  }

  protected abstract _assertJoin(args: JoinArgs): Promise<Result<void>>;

  async close(): Promise<void> {
    this.#streamer.close();
    await this.#listener.close();
  }

  #isFull({ userId }: Pick<JoinArgs, "userId">): boolean {
    const joinedByUser = [...this.#streamers.values()].filter((id) => id === userId);

    return this.#streamers.size >= MAX_STREAMS || joinedByUser.length >= MAX_STREAMS_PER_USER;
  }
}
