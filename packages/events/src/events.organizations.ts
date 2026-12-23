import { Events, type EventsArgs } from "./events";
import type { ListenerArgs } from "./listeners/_listener";
import { OrganizationStreamer } from "./listeners/organizations/streamer";
import { OrganizationListener } from "./listeners/organizations/listener";

export class OrganizationsEvents extends Events<OrganizationStreamer> {
  private constructor(args: EventsArgs<OrganizationStreamer>) {
    super(args);
  }

  static async start(args: ListenerArgs): Promise<OrganizationsEvents> {
    const streamer = OrganizationStreamer.create();
    const listener = OrganizationListener.create({ ...args, streamer });

    await listener.listen();

    return new this({ streamer, listener });
  }
}
