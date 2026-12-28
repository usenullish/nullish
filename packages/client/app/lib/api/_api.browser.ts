import { nonNullish, type Option } from "@usenullish/nullish-common";
import type { DbNotification } from "@usenullish/nullish-schema/db";
import { STREAM_ID_HEADER } from "@usenullish/nullish-schema/server";
import { Api } from "~/lib/api/_api";

type StreamId = DbNotification["Core"]["StreamId"];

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
