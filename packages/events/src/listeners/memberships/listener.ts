import {
  type DbNotification,
  DbNotificationSchema,
  NotificationChannel,
} from "@usenullish/nullish-schema/db";
import { Listener, type ListenerArgs } from "../_listener";
import type { Subscribers } from "../_subscribers";
import type { OrganizationStreamer } from "../organizations/streamer";

type MembershipListenerArgs = ListenerArgs & {
  streamer: OrganizationStreamer;
  subscribers: Subscribers;
};

export class MembershipListener extends Listener<
  typeof DbNotificationSchema.Core.MembershipDeletionsSchema
> {
  readonly #streamer: OrganizationStreamer;
  readonly #subscribers: Subscribers;

  private constructor({ streamer, subscribers, ...args }: MembershipListenerArgs) {
    super({
      ...args,
      channel: NotificationChannel.MEMBERSHIP_DELETIONS,
      payloadSchema: DbNotificationSchema.Core.MembershipDeletionsSchema,
    });

    this.#streamer = streamer;
    this.#subscribers = subscribers;
  }

  static create(args: MembershipListenerArgs): MembershipListener {
    return new this(args);
  }

  protected override notify({
    organizationId,
    userId,
    streamId,
  }: DbNotification["Core"]["MembershipDeletions"]): void {
    this.#streamer.broadcast({ organizationId, streamId, type: "memberships.deleted" });
    this.#subscribers.disconnect({ channel: organizationId, userId });
  }
}
