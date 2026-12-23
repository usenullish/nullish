import { PostgresChannel, type Events, EventsSchema } from "@usenullish/nullish-schema/events";
import type { OrganizationStreamer } from "./streamer";
import { Listener, type ListenerArgs } from "../_listener";

type OrganizationListenerArgs = ListenerArgs & { streamer: OrganizationStreamer };

export class OrganizationListener extends Listener<
  typeof EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema
> {
  readonly #streamer: OrganizationStreamer;

  private constructor({ streamer, ...args }: OrganizationListenerArgs) {
    super({
      ...args,
      channel: PostgresChannel.ORGANIZATION_CHANGES,
      payloadSchema: EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema,
    });

    this.#streamer = streamer;
  }

  static create(args: OrganizationListenerArgs): OrganizationListener {
    return new this(args);
  }

  protected override notify({ organizationId }: Events["Organizations"]["Payload"]): void {
    this.#streamer.notify({ organizationId });
  }
}
