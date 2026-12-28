import type { DbNotification } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import { Streamer } from "../_streamer";

type OrganizationChangedEvent = Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"];

type OrganizationChange = Pick<DbNotification["Core"]["OrganizationChanges"], "organizationId">;

export class OrganizationStreamer extends Streamer<OrganizationChangedEvent> {
  private constructor() {
    super();
  }

  static create(): OrganizationStreamer {
    return new this();
  }

  broadcast({ organizationId, ...event }: OrganizationChange & OrganizationChangedEvent): void {
    this._broadcast({ channel: organizationId, event });
  }
}
