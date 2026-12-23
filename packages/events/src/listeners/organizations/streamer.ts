import type { Events, OrganizationStreamEvent } from "@usenullish/nullish-schema/events";
import { Streamer } from "../_streamer";

type OrganizationId = Pick<Events["Organizations"]["Payload"], "organizationId">;

export class OrganizationStreamer extends Streamer<OrganizationStreamEvent> {
  private constructor() {
    super();
  }

  static create(): OrganizationStreamer {
    return new this();
  }

  notify({ organizationId }: OrganizationId): void {
    this._notify({ channel: organizationId, event: { type: "changed" } });
  }
}
