import {
  EventChannel,
  type Events,
  EventsSchema,
  type OrganizationStreamEvent,
  type StreamOrganizationEvents,
} from "@usenullish/nullish-schema/events";
import { Listener, type ListenerArgs } from "./_listener";

type Payload = Events["Organizations"]["Payload"];

export class OrganizationListener
  extends Listener<
    typeof EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema,
    OrganizationStreamEvent
  >
  implements StreamOrganizationEvents
{
  private constructor(args: ListenerArgs) {
    super({
      ...args,
      channel: EventChannel.ORGANIZATION_CHANGES,
      payloadSchema: EventsSchema.OrganizationsSchema.OrganizationChangesPayloadSchema,
    });
  }

  static async start(args: ListenerArgs): Promise<OrganizationListener> {
    const listener = new this(args);
    await listener._listen();
    return listener;
  }

  stream({
    organizationId,
    signal,
  }: Pick<Payload, "organizationId"> & {
    signal: AbortSignal;
  }): AsyncGenerator<OrganizationStreamEvent> {
    return this._subscribe({ audience: organizationId, signal });
  }

  protected override dispatch({ organizationId }: Payload): {
    audience: string;
    event: OrganizationStreamEvent;
  } {
    return { audience: organizationId, event: { type: "changed" } };
  }
}
