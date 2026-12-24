import type { Events, OrganizationStreamEvent } from "@usenullish/nullish-schema/events";
import { Streamer } from "../_streamer";

type OrganizationChange = Pick<Events["Organizations"]["Payload"], "organizationId" | "streamId">;

export class OrganizationStreamer extends Streamer<OrganizationStreamEvent> {
  private constructor() {
    super();
  }

  static create(): OrganizationStreamer {
    return new this();
  }

  notify({
    organizationId,
    streamId,
    type,
  }: OrganizationChange & Pick<OrganizationStreamEvent, "type">): void {
    this._notify({ channel: organizationId, event: { type }, source: streamId });
  }
}
