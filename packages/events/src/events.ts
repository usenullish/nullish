import type { Result } from "@usenullish/nullish-common";
import type { JoinOrganizationArgs, JoinedChannel } from "@usenullish/nullish-schema/events";
import type * as z from "zod";
import type { Listener } from "./listeners/_listener";
import type { Streamer } from "./listeners/_streamer";

export class EventsError extends Error {}

export interface EventsArgs<StreamEvent> {
  streamer: Streamer<StreamEvent>;
  listener: Listener<z.ZodType>;
}

export abstract class Events<StreamEvent> {
  readonly #streamer: Streamer<StreamEvent>;
  readonly #listener: Listener<z.ZodType>;

  protected constructor({ streamer, listener }: EventsArgs<StreamEvent>) {
    this.#streamer = streamer;
    this.#listener = listener;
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
      this.#streamer.stream({ channel, signal });

    return { status: "success", result: { stream } };
  }

  protected abstract _assertJoin(args: JoinOrganizationArgs): Promise<Result<void>>;

  async close(): Promise<void> {
    this.#streamer.close();
    await this.#listener.close();
  }
}
