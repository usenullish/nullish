import type {
  Events,
  OrganizationStreamEvent,
  StreamOrganizationEvents,
} from "@usenullish/nullish-schema/events";
import { Streamer } from "../_streamer";

type OrganizationId = Pick<Events["Organizations"]["Payload"], "organizationId">;

export class OrganizationStreamer
  extends Streamer<OrganizationStreamEvent>
  implements StreamOrganizationEvents
{
  private constructor() {
    super();
  }

  static create(): OrganizationStreamer {
    return new this();
  }

  notify({ organizationId }: OrganizationId): void {
    this._notify({ audience: organizationId, event: { type: "changed" } });
  }

  stream({
    organizationId,
    signal,
  }: OrganizationId & {
    signal: AbortSignal;
  }): AsyncGenerator<OrganizationStreamEvent> {
    return this._stream({ audience: organizationId, signal });
  }
}
