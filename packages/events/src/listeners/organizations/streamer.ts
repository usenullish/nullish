import type { Events, OrganizationStreamEvent } from "@usenullish/nullish-schema/events";
import { Streamer } from "../_streamer";

type OrganizationChange = Pick<Events["Organizations"]["Payload"], "organizationId">;

export class OrganizationStreamer extends Streamer<OrganizationStreamEvent> {
  private constructor() {
    super();
  }

  static create(): OrganizationStreamer {
    return new this();
  }

  broadcast({ organizationId, ...event }: OrganizationChange & OrganizationStreamEvent): void {
    this._broadcast({ channel: organizationId, event });
  }
}
