import { assertNonNullish } from "@usenullish/nullish-common";
import { type DbNotification, DbNotificationSchema } from "@usenullish/nullish-schema/db";
import { NotificationChannel } from "@usenullish/nullish-schema/db";
import type { Api } from "@usenullish/nullish-schema/server";
import type { OrganizationStreamer } from "./streamer";
import { Listener, type ListenerArgs } from "../_listener";

type Payload = DbNotification["Core"]["OrganizationChanges"];

type OrganizationChangedEvent = Api["OrganizationsEvents"]["Server"]["OrganizationChangedEvent"];

type SchemaTable = `${Payload["schema"]}.${Payload["table"]}`;

const EVENT_TYPES: Partial<Record<SchemaTable, OrganizationChangedEvent["type"]>> = {
  "billing.clients": "clients.changed",
  "billing.contacts": "contacts.changed",
  "billing.invoices": "invoices.changed",
  "billing.lines": "invoice_lines.changed",
  "banking.movements": "movements.changed",
  "ledger.journal_entries": "journal_entries.changed",
};

type OrganizationListenerArgs = ListenerArgs & { streamer: OrganizationStreamer };

export class OrganizationListener extends Listener<
  typeof DbNotificationSchema.Core.OrganizationChangesSchema
> {
  readonly #streamer: OrganizationStreamer;

  private constructor({ streamer, ...args }: OrganizationListenerArgs) {
    super({
      ...args,
      channel: NotificationChannel.ORGANIZATION_CHANGES,
      payloadSchema: DbNotificationSchema.Core.OrganizationChangesSchema,
    });

    this.#streamer = streamer;
  }

  static create(args: OrganizationListenerArgs): OrganizationListener {
    return new this(args);
  }

  protected override notify({ schema, table, ...rest }: Payload): void {
    const schemaTable: SchemaTable = `${schema}.${table}`;
    const type = EVENT_TYPES[schemaTable];

    assertNonNullish(type, `No event for the table ${schemaTable}`);

    this.#streamer.broadcast({ ...rest, type });
  }
}
