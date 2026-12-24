import { assertNonNullish } from "@usenullish/nullish-common";
import {
  PostgresChannel,
  type Events,
  EventsSchema,
  type OrganizationStreamEvent,
} from "@usenullish/nullish-schema/events";
import type { OrganizationStreamer } from "./streamer";
import { Listener, type ListenerArgs } from "../_listener";

type Payload = Events["Organizations"]["Payload"];

type SchemaTable = `${Payload["schema"]}.${Payload["table"]}`;

const EVENT_TYPES: Partial<Record<SchemaTable, OrganizationStreamEvent["type"]>> = {
  "billing.clients": "clients.changed",
};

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

  protected override notify({ organizationId, schema, table, streamId }: Payload): void {
    const schemaTable: SchemaTable = `${schema}.${table}`;
    const type = EVENT_TYPES[schemaTable];

    assertNonNullish(type, `No event for the table ${schemaTable}`);

    this.#streamer.notify({ organizationId, type, streamId });
  }
}
