import {
  type DbNotification,
  DbNotificationSchema,
  NotificationChannel,
} from "@usenullish/nullish-schema/db";
import { Listener, type ListenerArgs } from "../_listener";
import type { OrganizationStreamer } from "../organizations/streamer";

type MembershipListenerArgs = ListenerArgs & { streamer: OrganizationStreamer };

export class MembershipListener extends Listener<
  typeof DbNotificationSchema.Core.MembershipDeletionsSchema
> {
  readonly #streamer: OrganizationStreamer;

  private constructor({ streamer, ...args }: MembershipListenerArgs) {
    super({
      ...args,
      channel: NotificationChannel.MEMBERSHIP_DELETIONS,
      payloadSchema: DbNotificationSchema.Core.MembershipDeletionsSchema,
    });

    this.#streamer = streamer;
  }

  static create(args: MembershipListenerArgs): MembershipListener {
    return new this(args);
  }

  protected override notify({
    organizationId,
    streamId,
  }: DbNotification["Core"]["MembershipDeletions"]): void {
    this.#streamer.broadcast({ organizationId, streamId, type: "memberships.deleted" });
  }
}
