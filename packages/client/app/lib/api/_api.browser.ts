import { nonNullish, type Option } from "@usenullish/nullish-common";
import { STREAM_ID_HEADER } from "@usenullish/nullish-schema/events";
import { Api } from "~/lib/api/_api";
import type { StreamId } from "~/lib/streams/organization-events.stream";

export interface ApiStreamArgs {
  streamId?: Option<StreamId>;
}

export abstract class ApiBrowser extends Api {
  readonly #streamId: Option<StreamId>;

  protected constructor({ apiUrl, streamId }: { apiUrl: string } & ApiStreamArgs) {
    super({ apiUrl });
    this.#streamId = streamId;
  }

  protected _streamHeader(): { [STREAM_ID_HEADER]?: StreamId } {
    return { ...(nonNullish(this.#streamId) && { [STREAM_ID_HEADER]: this.#streamId }) };
  }
}
